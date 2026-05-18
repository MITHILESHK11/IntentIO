"use server";

import { getCollection, toObjectId, mapDoc, mapDocs } from "@/lib/mongodb";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";

// ── Helper: get current session user ─────────────────────────────────────────
async function getSessionUser() {
  const session = await auth();
  return session?.user as any ?? null;
}

// ── Load full system state ────────────────────────────────────────────────────
export async function getDatabaseStateAction() {
  try {
    const usersCollection = await getCollection("User");
    const deptsCollection = await getCollection("Department");
    const goalsCollection = await getCollection("Goal");
    const logsCollection = await getCollection("AuditLog");
    const notifsCollection = await getCollection("Notification");
    const settingsCollection = await getCollection("Settings");

    const [rawUsers, rawDepts, rawGoals, rawLogs, rawNotifs, rawSettings] =
      await Promise.all([
        usersCollection.find().toArray(),
        deptsCollection.find().toArray(),
        goalsCollection.find().toArray(),
        logsCollection.find().sort({ timestamp: -1 }).limit(100).toArray(),
        notifsCollection.find().sort({ timestamp: -1 }).toArray(),
        settingsCollection.findOne({ _id: "global_settings" as any }),
      ]);

    const users = mapDocs(rawUsers);
    const departments = mapDocs(rawDepts);
    const goals = mapDocs(rawGoals);
    const auditLogs = mapDocs(rawLogs);
    const notifications = mapDocs(rawNotifs);
    const settingsRaw = mapDoc(rawSettings);

    const settings = settingsRaw ?? {
      id: "global_settings",
      activeCycle: "Q1 Check-in",
      escalationGraceDays: JSON.stringify({ submission: 10, approval: 7, checkin: 15 }),
    };

    return {
      success: true,
      data: { users, departments, goals, auditLogs, notifications, settings, comments: {} },
    };
  } catch (error: any) {
    console.error("getDatabaseStateAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Create or update a goal ───────────────────────────────────────────────────
export async function saveGoalAction(
  goalData: any,
  userId: string,
  actorName: string
) {
  try {
    const goalsCollection = await getCollection("Goal");
    const logsCollection = await getCollection("AuditLog");

    const rawExisting = await goalsCollection.find({ userId: toObjectId(userId) }).toArray();
    const existingGoals = mapDocs(rawExisting).filter(
      (g) => g.id !== goalData.id
    );

    if (existingGoals.length >= 8) {
      return { success: false, error: "Maximum ceiling of 8 goals strictly enforced." };
    }
    if (goalData.weightage < 10) {
      return { success: false, error: "Each goal must carry a minimum weightage of 10%." };
    }

    const isLocked = existingGoals.some(
      (g) => g.status === "Approved" || g.status === "Pending Approval"
    );
    if (isLocked && !goalData.id?.startsWith("g_temp")) {
      return {
        success: false,
        error: "Goal Sheet is locked. Revisions require manager approval.",
      };
    }

    let saved: any;
    const isNew = !goalData.id || goalData.id.startsWith("g_temp");

    if (isNew) {
      const newGoalDoc = {
        userId: toObjectId(userId),
        thrustArea: goalData.thrustArea,
        title: goalData.title,
        description: goalData.description,
        uom: goalData.uom,
        target: String(goalData.target),
        weightage: goalData.weightage,
        isShared: goalData.isShared || false,
        primaryOwnerId: goalData.primaryOwnerId ? toObjectId(goalData.primaryOwnerId) : toObjectId(userId),
        status: "Draft",
        achievements: typeof goalData.achievements === "string" ? goalData.achievements : JSON.stringify(goalData.achievements || {
          "Q1 Check-in": { actual: "", date: "", status: "Not Started" },
          "Q2 Check-in": { actual: "", date: "", status: "Not Started" },
          "Q3 Check-in": { actual: "", date: "", status: "Not Started" },
          "Q4 Check-in": { actual: "", date: "", status: "Not Started" },
        }),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const res = await goalsCollection.insertOne(newGoalDoc);
      saved = { id: res.insertedId.toString(), ...newGoalDoc };
    } else {
      const achievementsStr = typeof goalData.achievements === "string"
        ? goalData.achievements
        : JSON.stringify(goalData.achievements);

      const updatePayload = {
        thrustArea: goalData.thrustArea,
        title: goalData.title,
        description: goalData.description,
        uom: goalData.uom,
        target: String(goalData.target),
        weightage: goalData.weightage,
        achievements: achievementsStr,
        updatedAt: new Date(),
      };

      await goalsCollection.updateOne(
        { _id: toObjectId(goalData.id) },
        { $set: updatePayload }
      );
      saved = { id: goalData.id, ...updatePayload };
    }

    await logsCollection.insertOne({
      user: actorName,
      action: isNew ? "Goal Created" : "Goal Updated",
      details: `Saved goal "${goalData.title}" under ${goalData.thrustArea} with ${goalData.weightage}% weightage.`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true, goal: mapDoc(saved) };
  } catch (error: any) {
    console.error("saveGoalAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Delete a goal ─────────────────────────────────────────────────────────────
export async function deleteGoalAction(goalId: string, actorName: string) {
  try {
    const goalsCollection = await getCollection("Goal");
    const logsCollection = await getCollection("AuditLog");

    const rawGoal = await goalsCollection.findOne({ _id: toObjectId(goalId) });
    const goal = mapDoc(rawGoal);
    if (!goal) return { success: false, error: "Goal not found." };

    if (goal.status === "Approved" || goal.status === "Pending Approval") {
      return { success: false, error: "Cannot delete a locked goal sheet." };
    }

    await goalsCollection.deleteOne({ _id: toObjectId(goalId) });

    await logsCollection.insertOne({
      user: actorName,
      action: "Goal Deleted",
      details: `Deleted draft goal "${goal.title}".`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("deleteGoalAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Submit Goal Sheet for approval ───────────────────────────────────────────
export async function submitGoalSheetAction(userId: string, actorName: string) {
  try {
    const goalsCollection = await getCollection("Goal");
    const usersCollection = await getCollection("User");
    const notifsCollection = await getCollection("Notification");
    const logsCollection = await getCollection("AuditLog");

    const rawGoals = await goalsCollection.find({ userId: toObjectId(userId) }).toArray();
    const userGoals = mapDocs(rawGoals);

    if (userGoals.length === 0) {
      return { success: false, error: "Please create at least one goal before submitting." };
    }

    const totalWeight = userGoals.reduce((s, g) => s + g.weightage, 0);
    if (totalWeight !== 100) {
      return {
        success: false,
        error: `Cumulative weightage must sum to exactly 100%. Current total: ${totalWeight}%.`,
      };
    }

    await goalsCollection.updateMany(
      { userId: toObjectId(userId) },
      { $set: { status: "Pending Approval", updatedAt: new Date() } }
    );

    const rawUser = await usersCollection.findOne({ _id: toObjectId(userId) });
    const user = mapDoc(rawUser);
    const managerId = user?.managerId;

    if (managerId) {
      await notifsCollection.insertOne({
        userId: toObjectId(managerId),
        channel: "teams",
        message: `💬 Teams: ${actorName} submitted their Goal Sheet for approval.`,
        actionType: "deep-link",
        targetMenu: "Team Goals",
        targetTab: userId,
        unread: true,
        timestamp: new Date(),
      });
    }

    await logsCollection.insertOne({
      user: actorName,
      action: "Scorecard Submitted",
      details: `Submitted goal sheet with ${userGoals.length} goals totalling 100% weightage.`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("submitGoalSheetAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Approve & Lock Goal Sheet ─────────────────────────────────────────────────
export async function approveGoalSheetAction(
  userId: string,
  activeCycle: string,
  managerComment: string,
  actorName: string
) {
  try {
    const goalsCollection = await getCollection("Goal");
    const notifsCollection = await getCollection("Notification");
    const usersCollection = await getCollection("User");
    const logsCollection = await getCollection("AuditLog");

    await goalsCollection.updateMany(
      { userId: toObjectId(userId) },
      { $set: { status: "Approved", updatedAt: new Date() } }
    );

    await notifsCollection.insertOne({
      userId: toObjectId(userId),
      channel: "teams",
      message: `💬 Teams: Your Manager approved and locked your Goal Sheet for ${activeCycle}.`,
      actionType: "deep-link",
      targetMenu: "Goals",
      targetTab: "current",
      unread: true,
      timestamp: new Date(),
    });

    const rawEmployee = await usersCollection.findOne({ _id: toObjectId(userId) });
    const employee = mapDoc(rawEmployee);

    await logsCollection.insertOne({
      user: actorName,
      action: "Scorecard Approved",
      details: `Approved and locked Goal Sheet for ${employee?.name ?? userId}. Review comments: ${managerComment}`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("approveGoalSheetAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Reject and unlock Goal Sheet ─────────────────────────────────────────────
export async function rejectGoalSheetAction(
  userId: string,
  activeCycle: string,
  managerComment: string,
  actorName: string
) {
  try {
    const goalsCollection = await getCollection("Goal");
    const notifsCollection = await getCollection("Notification");
    const logsCollection = await getCollection("AuditLog");

    await goalsCollection.updateMany(
      { userId: toObjectId(userId) },
      { $set: { status: "Draft", updatedAt: new Date() } }
    );

    await notifsCollection.insertOne({
      userId: toObjectId(userId),
      channel: "teams",
      message: `💬 Teams: Your Manager requested revisions on your Goal Sheet. Feedback: ${managerComment}`,
      actionType: "deep-link",
      targetMenu: "Goals",
      targetTab: "current",
      unread: true,
      timestamp: new Date(),
    });

    await logsCollection.insertOne({
      user: actorName,
      action: "Scorecard Rejected",
      details: `Returned Goal Sheet to Draft for revision. Feedback: ${managerComment}`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("rejectGoalSheetAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Log Check-In Achievement ──────────────────────────────────────────────────
export async function logCheckInAction(
  goalId: string,
  cycleId: string,
  actual: any,
  date: string,
  actorName: string
) {
  try {
    const goalsCollection = await getCollection("Goal");
    const logsCollection = await getCollection("AuditLog");

    const rawGoal = await goalsCollection.findOne({ _id: toObjectId(goalId) });
    const goal = mapDoc(rawGoal);
    if (!goal) return { success: false, error: "Goal not found." };

    let progress = 0;
    const target = goal.target;

    if (goal.uom === "% (Higher is better)" || goal.uom === "Numeric (Higher is better)") {
      progress = Math.min(200, Math.round((parseFloat(actual) / parseFloat(target)) * 100));
    } else if (goal.uom === "Numeric (Lower is better)") {
      progress = Math.min(200, Math.round((parseFloat(target) / parseFloat(actual)) * 100));
    } else if (goal.uom === "Zero-based") {
      progress = parseFloat(actual) === 0 ? 100 : 0;
    } else if (goal.uom === "Timeline") {
      const actDate = new Date(actual).getTime();
      const tarDate = new Date(target).getTime();
      if (actDate <= tarDate) {
        progress = 100;
      } else {
        const diffDays = Math.ceil((actDate - tarDate) / (1000 * 60 * 60 * 24));
        progress = Math.max(0, 100 - diffDays * 5);
      }
    }

    const achievements = goal.achievements
      ? (typeof goal.achievements === "string" ? JSON.parse(goal.achievements) : goal.achievements)
      : {};

    achievements[cycleId] = {
      actual,
      date,
      status: progress >= 100 ? "Completed" : "On Track",
      calculatedProgress: progress,
    };

    await goalsCollection.updateOne(
      { _id: toObjectId(goalId) },
      { $set: { achievements: JSON.stringify(achievements), updatedAt: new Date() } }
    );

    await logsCollection.insertOne({
      user: actorName,
      action: "Check-in Progress Logged",
      details: `Logged check-in for "${goal.title}". Achievement: ${actual}, Progress: ${progress}%.`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true, progress };
  } catch (error: any) {
    console.error("logCheckInAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Manager Target Override ───────────────────────────────────────────────────
export async function overrideTargetAction(
  goalId: string,
  newTarget: any,
  newWeight: number,
  actorName: string
) {
  try {
    const goalsCollection = await getCollection("Goal");
    const notifsCollection = await getCollection("Notification");
    const logsCollection = await getCollection("AuditLog");

    const rawGoal = await goalsCollection.findOne({ _id: toObjectId(goalId) });
    const goal = mapDoc(rawGoal);
    if (!goal) return { success: false, error: "Goal not found." };

    await goalsCollection.updateOne(
      { _id: toObjectId(goalId) },
      { $set: { target: String(newTarget), weightage: newWeight, updatedAt: new Date() } }
    );

    await notifsCollection.insertOne({
      userId: toObjectId(goal.userId),
      channel: "teams",
      message: `💬 Teams: Your Manager adjusted target/weightage values for "${goal.title}" inline.`,
      actionType: "deep-link",
      targetMenu: "Goals",
      targetTab: "current",
      unread: true,
      timestamp: new Date(),
    });

    await logsCollection.insertOne({
      user: actorName,
      action: "Manager Target Override",
      details: `Overrode target to "${newTarget}" and weight to ${newWeight}% for goal "${goal.title}".`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("overrideTargetAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Compliance Sweep ──────────────────────────────────────────────────────────
export async function runComplianceSweepAction(actorName: string) {
  try {
    const usersCollection = await getCollection("User");
    const goalsCollection = await getCollection("Goal");
    const notifsCollection = await getCollection("Notification");
    const logsCollection = await getCollection("AuditLog");

    const rawUsers = await usersCollection.find({ role: "Employee" }).toArray();
    const employees = mapDocs(rawUsers);

    let count = 0;

    for (const u of employees) {
      const rawGoals = await goalsCollection.find({ userId: toObjectId(u.id) }).toArray();
      const userGoals = mapDocs(rawGoals);

      const hasGoals = userGoals.length > 0;
      const hasPendingOrApproved = userGoals.some(
        (g) => g.status === "Pending Approval" || g.status === "Approved"
      );

      if (!hasGoals) {
        await notifsCollection.insertOne({
          userId: toObjectId(u.id),
          channel: "email",
          message: `⚠️ Escalation Level 3: Your goal sheet has not been started. Escalated to HR Director.`,
          unread: true,
          timestamp: new Date(),
        });
        if (u.managerId) {
          await notifsCollection.insertOne({
            userId: toObjectId(u.managerId),
            channel: "teams",
            message: `⚠️ Teams: ${u.name} under your team has not submitted goals. Grace period ended.`,
            unread: true,
            timestamp: new Date(),
          });
        }
        count += 2;
      } else if (!hasPendingOrApproved) {
        await notifsCollection.insertOne({
          userId: toObjectId(u.id),
          channel: "teams",
          message: `⚠️ Compliance Alert Level 2: Your Q1 goals are still in draft. Please submit for approval.`,
          unread: true,
          timestamp: new Date(),
        });
        count += 1;
      }
    }

    await logsCollection.insertOne({
      user: actorName,
      action: "Compliance Sweeper Triggered",
      details: `System-wide grace period checks complete. ${count} notifications dispatched.`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true, count };
  } catch (error: any) {
    console.error("runComplianceSweepAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Mark notification read ────────────────────────────────────────────────────
export async function markNotificationReadAction(notifId: string) {
  try {
    const notifsCollection = await getCollection("Notification");
    await notifsCollection.updateOne(
      { _id: toObjectId(notifId) },
      { $set: { unread: false } }
    );
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("markNotificationReadAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Admin: update settings ────────────────────────────────────────────────────
export async function updateSettingsAction(settings: any, actorName: string) {
  try {
    const settingsCollection = await getCollection("Settings");
    const logsCollection = await getCollection("AuditLog");

    const graceDaysStr = typeof settings.escalationGraceDays === "string"
      ? settings.escalationGraceDays
      : JSON.stringify(settings.escalationGraceDays);

    await settingsCollection.updateOne(
      { _id: "global_settings" as any },
      {
        $set: {
          activeCycle: settings.activeCycle,
          escalationGraceDays: graceDaysStr,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await logsCollection.insertOne({
      user: actorName,
      action: "Settings Updated",
      details: `Active cycle updated to: ${settings.activeCycle}`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("updateSettingsAction failed:", error);
    return { success: false, error: error.message };
  }
}

// ── Admin: unlock a user's goal sheet ────────────────────────────────────────
export async function adminUnlockGoalSheetAction(userId: string, actorName: string) {
  try {
    const goalsCollection = await getCollection("Goal");
    const usersCollection = await getCollection("User");
    const notifsCollection = await getCollection("Notification");
    const logsCollection = await getCollection("AuditLog");

    await goalsCollection.updateMany(
      { userId: toObjectId(userId) },
      { $set: { status: "Draft", updatedAt: new Date() } }
    );

    const rawUser = await usersCollection.findOne({ _id: toObjectId(userId) });
    const user = mapDoc(rawUser);

    await notifsCollection.insertOne({
      userId: toObjectId(userId),
      channel: "teams",
      message: `💬 Teams: HR Admin unlocked your goal sheet. You may now revise and resubmit.`,
      unread: true,
      timestamp: new Date(),
    });

    await logsCollection.insertOne({
      user: actorName,
      action: "Admin Sheet Unlock",
      details: `HR Admin force-unlocked goal sheet for ${user?.name ?? userId}. Returned to Draft.`,
      timestamp: new Date(),
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("adminUnlockGoalSheetAction failed:", error);
    return { success: false, error: error.message };
  }
}
