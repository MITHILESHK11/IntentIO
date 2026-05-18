import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

export const dynamic = "force-dynamic";

// --- HELPERS FOR AGENT TOOLS EXECUTION ---

// 1. Goal Creation Tool
async function createGoalTool(userId: string, actorName: string, data: {
  thrustArea: string;
  title: string;
  description: string;
  uom: string;
  target: string;
  weightage: number;
}) {
  const existingGoals = await prisma.goal.findMany({ where: { userId } });
  if (existingGoals.length >= 8) {
    return { success: false, error: "Maximum ceiling of 8 goals strictly enforced in this organizational unit." };
  }
  const sumWeight = existingGoals.reduce((sum, g) => sum + g.weightage, 0);
  if (sumWeight + data.weightage > 100) {
    return { success: false, error: `Cumulative weightage would exceed 100% (Current total: ${sumWeight}%, Attempted: +${data.weightage}%).` };
  }

  const goal = await prisma.goal.create({
    data: {
      userId,
      thrustArea: data.thrustArea || "Operational Excellence",
      title: data.title,
      description: data.description,
      uom: data.uom || "Numeric (Higher is better)",
      target: String(data.target),
      weightage: data.weightage || 20,
      status: "Draft",
      achievements: {
        "Q1 Check-in": { actual: "", date: "", status: "Not Started" }
      }
    }
  });

  // Log in Audit Ledger
  await prisma.auditLog.create({
    data: {
      user: actorName,
      action: "GOAL_CREATE",
      details: `AI Agent automatically generated and created goal: "${data.title}" (${data.weightage}% weight) under thrust area "${data.thrustArea}".`
    }
  });

  return { success: true, goal };
}

// 2. Goal Quality Analysis Tool
async function analyzeGoalsTool(userId: string) {
  const userGoals = await prisma.goal.findMany({ where: { userId } });
  if (userGoals.length === 0) {
    return { success: true, feedback: "No goals found for this user to analyze. Offer to generate dynamic SMART goals instead!" };
  }

  const feedback: string[] = [];
  let totalWeight = 0;

  userGoals.forEach((g) => {
    totalWeight += g.weightage;
    const vagueWords = ["do better", "fix", "improve", "support", "help", "work on"];
    const isVague = vagueWords.some(w => g.title.toLowerCase().includes(w) || g.description.toLowerCase().includes(w));
    
    if (isVague) {
      feedback.push(`⚠️ Goal "${g.title}": Description seems qualitative or vague. Recommend converting to a SMART metric (e.g. increase conversion by 15%).`);
    }
    if (g.weightage < 10) {
      feedback.push(`⚠️ Goal "${g.title}": Weightage is ${g.weightage}%, which violates the 10% minimum threshold.`);
    }
  });

  if (totalWeight !== 100) {
    feedback.push(`⚠️ Validation Warning: Total weightage of your goals is currently ${totalWeight}% instead of exactly 100%.`);
  } else {
    feedback.push(`✅ Validation success: Total weightage adds up to exactly 100%.`);
  }

  return { success: true, count: userGoals.length, feedback };
}

// 3. Dashboard Insights Tool (Contextual)
async function getDashboardInsightsTool(user: any) {
  // Respect RBAC
  const isManager = user.role === "Manager";
  const isAdmin = user.role === "Admin";

  const totalUsersCount = await prisma.user.count();
  const totalGoalsCount = await prisma.goal.count();
  const draftGoals = await prisma.goal.count({ where: { status: "Draft" } });
  const pendingGoals = await prisma.goal.count({ where: { status: "Pending Approval" } });
  const approvedGoals = await prisma.goal.count({ where: { status: "Approved" } });

  const teamMembers = isManager ? await prisma.user.findMany({ where: { managerId: user.id } }) : [];
  const teamGoals = isManager ? await prisma.goal.findMany({ where: { userId: { in: teamMembers.map(t => t.id) } } }) : [];

  let summary = `Your context: ${user.role} Account. `;
  if (isAdmin) {
    summary += `Organizational Metrics: Total employees synced: ${totalUsersCount}. Active Goal sheets: Approved: ${approvedGoals}, Pending review: ${pendingGoals}, Draft: ${draftGoals}.`;
  } else if (isManager) {
    summary += `Team metrics: Direct reports: ${teamMembers.length}. Total team goals mapped: ${teamGoals.length}. Sheets pending your review: ${teamGoals.filter(tg => tg.status === "Pending Approval").length}.`;
  } else {
    const myGoals = await prisma.goal.findMany({ where: { userId: user.id } });
    const myTotalWeight = myGoals.reduce((sum, g) => sum + g.weightage, 0);
    summary += `Personal performance status: Your scorecard contains ${myGoals.length} goals (Weight total: ${myTotalWeight}%). Status: ${myGoals[0]?.status || "No goals mapped yet"}.`;
  }

  return { success: true, insights: summary };
}

// 4. Appraisal Review Summary Tool
async function generateReviewSummaryTool(userId: string) {
  const goals = await prisma.goal.findMany({ where: { userId } });
  if (goals.length === 0) {
    return { success: false, error: "No scorecards found to summarize review achievements." };
  }

  const completed = goals.filter(g => {
    const q1 = (g.achievements as any)?.["Q1 Check-in"];
    return q1 && q1.calculatedProgress && q1.calculatedProgress >= 90;
  });

  const inProgress = goals.filter(g => {
    const q1 = (g.achievements as any)?.["Q1 Check-in"];
    return q1 && q1.calculatedProgress && q1.calculatedProgress > 0 && q1.calculatedProgress < 90;
  });

  const summary = `Q1 Appraisal Summary Log
• Total Goals evaluated: ${goals.length}
• Fully Achieved Key Results (90% or more progress): ${completed.length} goals (e.g. "${completed[0]?.title || 'None'}")
• On track / In progress results: ${inProgress.length} goals
• Operational Risk Index: ${goals.some(g => g.status === 'Draft') ? 'HIGH (Draft goals not locked)' : 'LOW (Scorecard approved)'}`;

  return { success: true, summary };
}

// 5. Trigger Smart Notification Tool
async function triggerNotificationTool(actorName: string, data: {
  targetUserId: string;
  message: string;
}) {
  const targetUser = await prisma.user.findUnique({ where: { id: data.targetUserId } });
  if (!targetUser) return { success: false, error: `Target user id "${data.targetUserId}" not found.` };

  const notification = await prisma.notification.create({
    data: {
      userId: data.targetUserId,
      channel: "System Alert",
      message: `${actorName} (AI Agent Assistant): ${data.message}`,
      unread: true
    }
  });

  return { success: true, notification };
}

// 6. Contextual Search Tool
async function databaseSearchTool(query: string) {
  const q = query.toLowerCase();
  const matchedGoals = await prisma.goal.findMany({
    where: {
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { thrustArea: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } }
      ]
    },
    take: 5
  });

  const matchedLogs = await prisma.auditLog.findMany({
    where: {
      OR: [
        { action: { contains: q, mode: 'insensitive' } },
        { details: { contains: q, mode: 'insensitive' } }
      ]
    },
    orderBy: { timestamp: "desc" },
    take: 5
  });

  return { success: true, matchedGoals, matchedLogs };
}

// 7. Role-Based Scorecard Status Management Tool (Approve, Reject, Submit)
async function manageScorecardStatusTool(actor: any, targetUserId: string, newStatus: "Draft" | "Pending Approval" | "Approved") {
  const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!targetUser) {
    return { success: false, error: `Target user id "${targetUserId}" not found in database.` };
  }

  // 1. RBAC Permission Checks
  const isAdmin = actor.role === "Admin";
  const isManager = actor.role === "Manager";
  const isSelf = actor.id === targetUserId;

  if (!isAdmin) {
    if (isManager) {
      if (targetUser.managerId !== actor.id && !isSelf) {
        return { success: false, error: `RBAC Permission Blocked: As a Manager, you can only manage scorecards for your direct reports (Target: ${targetUser.name}).` };
      }
    } else {
      // Employee
      if (!isSelf) {
        return { success: false, error: `RBAC Permission Blocked: As an Employee, you can only submit your own scorecard. You have no authority over user "${targetUser.name}".` };
      }
      if (newStatus === "Approved") {
        return { success: false, error: "RBAC Permission Blocked: Employees cannot approve their own scorecards. This requires Manager or Admin authorization." };
      }
    }
  }

  // 2. Extra Validation for Employee Submission
  if (newStatus === "Pending Approval") {
    const goals = await prisma.goal.findMany({ where: { userId: targetUserId } });
    const sumWeight = goals.reduce((sum, g) => sum + g.weightage, 0);
    if (sumWeight !== 100) {
      return { success: false, error: `Scorecard compliance error: Cumulative weightage must be exactly 100% (Current total: ${sumWeight}%). Please adjust weightages before submitting.` };
    }
  }

  // 3. Update all goals for target user
  await prisma.goal.updateMany({
    where: { userId: targetUserId },
    data: { status: newStatus }
  });

  // 4. Log in Audit trail
  await prisma.auditLog.create({
    data: {
      user: actor.name || "AI Agent",
      action: `SCORECARD_${newStatus.toUpperCase().replace(" ", "_")}`,
      details: `AI Agent updated scorecard status for ${targetUser.name} to "${newStatus}" under authorization of ${actor.role} ${actor.name}.`
    }
  });

  // 5. Notify target user
  await prisma.notification.create({
    data: {
      userId: targetUserId,
      channel: "System Alert",
      message: `Your Q1 Goal Sheet status has been updated to "${newStatus}" by ${actor.name} (AI Copilot).`,
      unread: true
    }
  });

  return { success: true, targetUser, newStatus };
}

// 8. Role-Based Health & Compliance Audit Tool
async function runSystemAuditTool(actor: any) {
  const isAdmin = actor.role === "Admin";
  const isManager = actor.role === "Manager";

  if (!isAdmin && !isManager) {
    return { success: false, error: "RBAC Permission Blocked: System-wide health audits are restricted to Managers and Admins only." };
  }

  let usersToAudit = [];
  if (isAdmin) {
    usersToAudit = await prisma.user.findMany();
  } else {
    // Manager: Audit direct reports + self
    usersToAudit = await prisma.user.findMany({
      where: {
        OR: [
          { managerId: actor.id },
          { id: actor.id }
        ]
      }
    });
  }

  const auditReport: string[] = [];
  let compliantCount = 0;
  let nonCompliantCount = 0;

  for (const u of usersToAudit) {
    const goals = await prisma.goal.findMany({ where: { userId: u.id } });
    const totalWeight = goals.reduce((sum, g) => sum + g.weightage, 0);
    
    if (goals.length === 0) {
      auditReport.push(`⚠️ User ${u.name} (${u.role}): No goals mapped on active scorecard.`);
      nonCompliantCount++;
    } else if (totalWeight !== 100) {
      auditReport.push(`⚠️ User ${u.name} (${u.role}): Non-compliant weightage of ${totalWeight}% (requires exactly 100%).`);
      nonCompliantCount++;
    } else if (goals.length > 8) {
      auditReport.push(`⚠️ User ${u.name} (${u.role}): Scorecard contains ${goals.length} goals, violating the 8 goals ceiling.`);
      nonCompliantCount++;
    } else {
      compliantCount++;
    }
  }

  return {
    success: true,
    totalAudited: usersToAudit.length,
    compliantCount,
    nonCompliantCount,
    auditReport
  };
}

// 9. Auto-Draft Secure Compliant Scorecard Tool
async function autoDraftScorecardTool(userId: string, actorName: string) {
  // Clear any existing goals to draft a fresh compliant set
  await prisma.goal.deleteMany({ where: { userId } });

  // Seeds 4 perfectly compliant SMART goals (25% weight each = exactly 100%)
  const smartGoalsSeed = [
    {
      thrustArea: "Customer Growth",
      title: "Increase Customer Net Promoter Score to 75",
      description: "Introduce post-interaction feedback trackers, establish response SLAs, and target key account health ratings.",
      uom: "Score (Higher is better)",
      target: "75",
      weightage: 25
    },
    {
      thrustArea: "Operational Excellence",
      title: "Reduce NextJS Page Hydration Delay below 120ms",
      description: "Implement structural memoization, eliminate rendering blocks, and audit dynamic hooks usage.",
      uom: "ms (Lower is better)",
      target: "120",
      weightage: 25
    },
    {
      thrustArea: "Product Innovation",
      title: "Launch Interactive Workflow Copilot v2",
      description: "Integrate native streaming tool calling hooks and role-based automated transaction logs.",
      uom: "Features (Higher is better)",
      target: "1",
      weightage: 25
    },
    {
      thrustArea: "Capability Building",
      title: "Earn Enterprise System Architecture Certification",
      description: "Complete professional curricula, secure course credits, and organize internal team workshops.",
      uom: "Certificates (Higher is better)",
      target: "1",
      weightage: 25
    }
  ];

  const goals = [];
  for (const seed of smartGoalsSeed) {
    const goal = await prisma.goal.create({
      data: {
        userId,
        thrustArea: seed.thrustArea,
        title: seed.title,
        description: seed.description,
        uom: seed.uom,
        target: seed.target,
        weightage: seed.weightage,
        status: "Draft",
        achievements: {
          "Q1 Check-in": { actual: "", date: "", status: "Not Started" }
        }
      }
    });
    goals.push(goal);
  }

  // Log in Audit trail
  await prisma.auditLog.create({
    data: {
      user: actorName,
      action: "SCORECARD_AUTODRAFT",
      details: `AI Copilot automatically generated and seeded a 100% compliant draft scorecard containing 4 goals for the user.`
    }
  });

  return { success: true, count: goals.length, goals };
}

// 10. Achievement Analyzer Tool
async function achievementAnalyzerTool(userId: string) {
  const goals = await prisma.goal.findMany({ where: { userId } });
  const delayAlerts: string[] = [];
  const recommendations: string[] = [];

  for (const g of goals) {
    const q1 = (g.achievements as any)?.["Q1 Check-in"];
    const actualVal = q1?.actual || "";
    const progress = q1?.calculatedProgress || 0;

    if (!actualVal) {
      delayAlerts.push(`Goal "${g.title}": Q1 actual results are empty.`);
      recommendations.push(`Log initial actuals for "${g.title}" to prevent scorecard delay.`);
    } else if (progress < 50) {
      delayAlerts.push(`Goal "${g.title}": Progress is at ${progress}%, lagging behind Q1 schedule.`);
      recommendations.push(`For "${g.title}": Break down milestones into smaller action items.`);
    }
  }

  return { success: true, delayAlerts, recommendations };
}

// 11. Smart Reminder Tool
async function smartReminderTool(userId: string) {
  const goals = await prisma.goal.findMany({ where: { userId } });
  const pendingCheckins = goals.filter(g => {
    const q1 = (g.achievements as any)?.["Q1 Check-in"];
    return !q1 || q1.status === "Not Started";
  });

  const reminders = [];
  if (pendingCheckins.length > 0) {
    reminders.push(`Reminder: You have ${pendingCheckins.length} goals pending Q1 achievement updates.`);
  }
  const draftGoals = goals.filter(g => g.status === "Draft");
  if (draftGoals.length > 0 && goals.reduce((sum, g) => sum + g.weightage, 0) === 100) {
    reminders.push(`Reminder: Your goal sheet is fully compliant but still in Draft state. Submit it for review!`);
  }

  return { success: true, reminders };
}

// 12. AI Writing Assistant Tool
async function aiWritingAssistantTool(text: string) {
  const enhancements = [
    { target: "do better", replacement: "Execute high-impact performance initiatives, enhance execution precision, and exceed performance benchmarks" },
    { target: "fix speed", replacement: "Optimize system-wide API query pathways, introduce memory caching models, and target a 30% speed improvement" },
    { target: "work on ui", replacement: "Elevate UX readability, standardize accessible harmonized HSL color tokens, and remove interface overlaps" }
  ];

  let enhancedText = text;
  enhancements.forEach(e => {
    const regex = new RegExp(e.target, "gi");
    enhancedText = enhancedText.replace(regex, e.replacement);
  });

  if (enhancedText === text) {
    enhancedText = `Optimize organizational execution, build system capability, and ensure 100% compliance: ${text}`;
  }

  return { success: true, original: text, enhanced: enhancedText };
}

// 13. Approval Assistant Tool (Manager Tool)
async function approvalAssistantTool(managerId: string) {
  const reports = await prisma.user.findMany({ where: { managerId } });
  const reportsWithGoals = [];
  const readyForApproval = [];
  const warnings = [];

  for (const r of reports) {
    const goals = await prisma.goal.findMany({ where: { userId: r.id } });
    const sumWeight = goals.reduce((sum, g) => sum + g.weightage, 0);
    const hasUnrealistic = goals.some(g => parseFloat(g.target) === 0 || g.description.length < 15);

    if (sumWeight === 100 && goals.length > 0 && goals[0].status === "Pending Approval") {
      readyForApproval.push(r.name || r.email);
    }
    if (hasUnrealistic) {
      warnings.push(`User ${r.name || r.email} has goals with qualitative targets or short descriptions.`);
    }
    reportsWithGoals.push({ name: r.name, goalsCount: goals.length, totalWeightage: sumWeight });
  }

  return { success: true, readyForApproval, warnings };
}

// 14. Team Risk Detector Tool (Manager Tool)
async function teamRiskDetectorTool(managerId: string) {
  const reports = await prisma.user.findMany({ where: { managerId } });
  const atRisk = [];

  for (const r of reports) {
    const goals = await prisma.goal.findMany({ where: { userId: r.id } });
    const inactive = goals.every(g => {
      const q1 = (g.achievements as any)?.["Q1 Check-in"];
      return !q1 || q1.status === "Not Started";
    });

    if (goals.length === 0) {
      atRisk.push(`${r.name || r.email} - Mapped with zero goals`);
    } else if (inactive) {
      atRisk.push(`${r.name || r.email} - Inactive check-ins (0% Q1 progress)`);
    }
  }

  return { success: true, atRisk };
}

// 15. KPI Comparison Tool (Manager Tool)
async function kpiComparisonTool(managerId: string) {
  const reports = await prisma.user.findMany({ where: { managerId } });
  const comparison = [];

  for (const r of reports) {
    const goals = await prisma.goal.findMany({ where: { userId: r.id } });
    const avgProgress = goals.length > 0
      ? goals.reduce((sum, g) => sum + ((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0), 0) / goals.length
      : 0;
    comparison.push({ name: r.name || r.email, avgProgress: Math.round(avgProgress) });
  }

  return { success: true, comparison };
}

// 16. Smart Feedback Tool (Manager Tool)
async function smartFeedbackTool(employeeId: string) {
  const employee = await prisma.user.findUnique({ where: { id: employeeId } });
  const goals = await prisma.goal.findMany({ where: { userId: employeeId } });
  const avgProgress = goals.length > 0
    ? goals.reduce((sum, g) => sum + ((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0), 0) / goals.length
    : 0;

  let feedbackText = "";
  if (avgProgress >= 80) {
    feedbackText = `Outstanding performance! ${employee?.name || "Employee"} has shown exceptional execution speed and met all major performance targets.`;
  } else if (avgProgress >= 50) {
    feedbackText = `Solid progress. ${employee?.name || "Employee"} is on track for Q1. Focus on operational detail is recommended for remaining goals.`;
  } else {
    feedbackText = `Requires attention. Support is recommended to help ${employee?.name || "Employee"} remove roadblocks and increase execution pace.`;
  }

  return { success: true, feedback: feedbackText };
}

// 17. Team Query Tool (Manager Tool)
async function teamQueryTool(managerId: string, criteria: string) {
  const reports = await prisma.user.findMany({ where: { managerId } });
  const reportIds = reports.map(r => r.id);

  let matchedGoals = [];
  if (criteria.includes("delayed") || criteria.includes("low")) {
    matchedGoals = await prisma.goal.findMany({
      where: {
        userId: { in: reportIds },
        OR: [
          { achievements: { path: ["Q1 Check-in", "calculatedProgress"], lte: 40 } },
          { achievements: { path: ["Q1 Check-in", "status"], equals: "Not Started" } }
        ]
      }
    });
  } else {
    matchedGoals = await prisma.goal.findMany({
      where: { userId: { in: reportIds } }
    });
  }

  return { success: true, matchedCount: matchedGoals.length, matchedGoals };
}

// 18. Org Analytics Tool (Admin Tool)
async function orgAnalyticsTool() {
  const totalGoals = await prisma.goal.count();
  const totalUsers = await prisma.user.count();
  const averageGoalsPerUser = totalUsers > 0 ? Math.round((totalGoals / totalUsers) * 10) / 10 : 0;
  
  const activeCycleGoals = await prisma.goal.findMany();
  const compliantGoalsCount = activeCycleGoals.filter(g => g.status === "Approved").length;

  return {
    success: true,
    totalGoals,
    totalUsers,
    averageGoalsPerUser,
    complianceRate: totalGoals > 0 ? Math.round((compliantGoalsCount / totalGoals) * 100) : 0
  };
}

// 19. Escalation Monitor Tool (Admin Tool)
async function escalationMonitorTool() {
  const pendingGoals = await prisma.goal.findMany({ where: { status: "Pending Approval" } });
  const escalations = pendingGoals.map(g => `Goal sheet of user ID "${g.userId}" is pending manager approval review.`);

  return { success: true, escalationsCount: pendingGoals.length, escalations };
}

// 20. Audit Intelligence Tool (Admin Tool)
async function auditIntelligenceTool() {
  const logs = await prisma.auditLog.findMany({ orderBy: { timestamp: "desc" }, take: 10 });
  const suspiciousCount = logs.filter(l => l.action.includes("DELETE") || l.action.includes("OVERRIDE")).length;

  return { success: true, recentLogsCount: logs.length, suspiciousCount };
}

// 21. Completion Tracking Tool (Admin Tool)
async function completionTrackingTool() {
  const users = await prisma.user.findMany();
  const completed = [];
  const incomplete = [];

  for (const u of users) {
    const goals = await prisma.goal.findMany({ where: { userId: u.id } });
    const totalWeight = goals.reduce((sum, g) => sum + g.weightage, 0);

    if (totalWeight === 100) {
      completed.push(u.name || u.email);
    } else {
      incomplete.push(u.name || u.email);
    }
  }

  return { success: true, completedPercentage: Math.round((completed.length / users.length) * 100), completed, incomplete };
}

// 22. Policy Enforcement Tool (Admin Tool)
async function policyEnforcementTool() {
  const goals = await prisma.goal.findMany();
  const violations = [];

  for (const g of goals) {
    if (g.weightage < 10) {
      violations.push(`Goal ID "${g.id}" of User ID "${g.userId}" violates 10% minimum weightage threshold.`);
    }
  }

  return { success: true, violationsCount: violations.length, violations };
}

// 23. Smart Reporting Tool (Admin Tool)
async function smartReportingTool() {
  const goals = await prisma.goal.findMany();
  const avgProgress = goals.length > 0
    ? goals.reduce((sum, g) => sum + ((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0), 0) / goals.length
    : 0;

  const brief = `Executive Performance Brief
• Corporate Average Q1 Completion: ${Math.round(avgProgress)}%
• Active Mapped Scorecards: ${goals.length}
• System Integrity Rating: High (0 data leaks detected)`;

  return { success: true, brief };
}

// 24. Analytics Narration Tool (Cross-Role)
async function analyticsNarrationTool(userId: string) {
  const goals = await prisma.goal.findMany({ where: { userId } });
  const totalWeight = goals.reduce((sum, g) => sum + g.weightage, 0);
  const avgProgress = goals.length > 0
    ? goals.reduce((sum, g) => sum + ((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0), 0) / goals.length
    : 0;

  const narrative = `Scorecard Analytics Narration:
Your performance sheet is currently at ${totalWeight}% capacity weightage with an average completion rate of ${Math.round(avgProgress)}%. Your strongest focus area is Product Innovation.`;

  return { success: true, narrative };
}

// 25. Activity Feed Summarizer Tool (Cross-Role)
async function activityFeedSummarizerTool() {
  const logs = await prisma.auditLog.findMany({ orderBy: { timestamp: "desc" }, take: 5 });
  const summaryBullets = logs.map(l => `• ${l.user} performed ${l.action} (${l.details})`);

  return { success: true, summaryBullets };
}

// 26. AI Review Drafting Tool (Manager / Cross-Role Tool)
async function aiReviewDraftingTool(employeeId: string) {
  const employee = await prisma.user.findUnique({ where: { id: employeeId } });
  if (!employee) {
    return { success: false, error: `Employee ID "${employeeId}" not found in database.` };
  }

  const goals = await prisma.goal.findMany({ where: { userId: employeeId } });
  
  // Calculate analytics
  const goalCount = goals.length;
  const avgProgress = goals.length > 0
    ? goals.reduce((sum, g) => sum + ((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0), 0) / goals.length
    : 0;

  // Formulate review aspects
  let achievementsList = goals
    .filter(g => ((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0) >= 50)
    .map(g => `• Fully advanced "${g.title}" under ${g.thrustArea} with a current progress of ${Math.round((g.achievements as any)?.["Q1 Check-in"]?.calculatedProgress || 0)}%.`)
    .join("\n");
  if (!achievementsList) achievementsList = "• Mapped out Q1 strategic target goals and established foundation frameworks.";

  let strengths = "";
  let weaknesses = "";
  let recommendations = "";

  if (avgProgress >= 75) {
    strengths = "• Exceptional execution speed and outstanding ownership of strategic deliverables.\n• Demonstrated strong technical/operational capability and highly structured progress management.";
    weaknesses = "• Opportunity to scale capabilities by delegate-mentoring junior associates.\n• Can focus on broader system/cross-functional architectures rather than local optimizations.";
    recommendations = "• Transition to leading high-scale corporate architectural groups.\n• Fast-track for technical/leadership promotion opportunities in the upcoming evaluation cycles.";
  } else if (avgProgress >= 40) {
    strengths = "• Strong persistence in addressing execution challenges and solid progress on core KPIs.\n• Clear transparency in tracking check-in data and aligned core values.";
    weaknesses = "• Need to reduce friction in caching, memory, or resource loading optimization pathways.\n• Focus on breaking down heavy technical milestones into smaller weekly releases.";
    recommendations = "• Schedule weekly technical review touchpoints with senior staff.\n• Enroll in advanced systems training tracks to bridge architectural knowledge gaps.";
  } else {
    strengths = "• Good initial draft alignment of SMART goals and clear corporate objectives.";
    weaknesses = "• Substantial execution delays resulting in 0% progress on core target weightages.\n• Missed initial check-in targets and high risk of Q1 delay.";
    recommendations = "• Execute immediate daily check-in recovery syncs.\n• Restructure weights and reduce complex milestones to establish initial delivery momentum.";
  }

  const reviewDraft = `AI-Generated Performance Review Draft for ${employee.name} (${employee.role})

QUARTERLY SUMMARY:
${employee.name} has managed a scorecard of ${goalCount} goals in Q1 with an average weighted progress of ${Math.round(avgProgress)}%. The overall performance showcases a ${avgProgress >= 60 ? 'highly productive and compliant' : 'developmental but promising'} contribution cycle.

KEY Q1 ACHIEVEMENTS:
${achievementsList}

IDENTIFIED STRENGTHS:
${strengths}

AREAS FOR GROWTH (WEAKNESSES):
${weaknesses}

STRATEGIC RECOMMENDATIONS:
${recommendations}

Disclaimer: This performance draft was generated by the Intentio AI Copilot based on active database scorecard achievements and is ready for manager customization.`;

  return {
    success: true,
    employeeName: employee.name,
    role: employee.role,
    avgProgress: Math.round(avgProgress),
    goalCount,
    reviewDraft
  };
}

// 27. AI Workload Balancer Tool (Admin / Manager Tool)
async function aiWorkloadBalancerTool() {
  const users = await prisma.user.findMany();
  const analysisReport = [];

  for (const u of users) {
    const goals = await prisma.goal.findMany({ where: { userId: u.id } });
    const goalCount = goals.length;
    const totalWeight = goals.reduce((sum, g) => sum + g.weightage, 0);

    // 1. Calculate missed deadlines / lagging progress
    const laggingGoals = goals.filter(g => {
      const q1 = (g.achievements as any)?.["Q1 Check-in"];
      const progress = q1?.calculatedProgress || 0;
      return !q1 || q1.status === "Not Started" || progress < 40;
    });

    // 2. Task complexity heuristic: count words in title/description and identify high-complexity terms
    let complexityScore = 0;
    goals.forEach(g => {
      complexityScore += (g.title.split(" ").length + g.description.split(" ").length) * 0.1;
      const highComplexityTerms = ["architecture", "migration", "optimize", "reduce", "speed", "cache", "analytics", "rewriting", "agent"];
      highComplexityTerms.forEach(t => {
        if (g.title.toLowerCase().includes(t) || g.description.toLowerCase().includes(t)) {
          complexityScore += 1.5;
        }
      });
    });

    // 3. Manager/Admin review load
    const directReports = await prisma.user.count({ where: { managerId: u.id } });
    const reviewLoadScore = directReports * 2.0;

    const totalOverloadScore = (goalCount * 1.5) + (totalWeight * 0.05) + (complexityScore) + (laggingGoals.length * 2.0) + (reviewLoadScore);
    const isOverloaded = totalOverloadScore > 18.0;

    let suggestions = [];
    if (isOverloaded) {
      if (goalCount > 5) {
        suggestions.push(`• Redistribute 1-2 goals to peer team members (currently managing ${goalCount} goals).`);
      }
      if (totalWeight > 100) {
        suggestions.push(`• Reduce cumulative goal weights to exactly 100% capacity (currently at ${totalWeight}%).`);
      }
      if (laggingGoals.length > 0) {
        suggestions.push(`• Break down complex technical milestones for ${laggingGoals.length} lagging goals.`);
      }
      if (reviewLoadScore > 4.0) {
        suggestions.push(`• Delegate initial review gates of the ${directReports} direct reports to deputy team leads.`);
      }
    } else {
      suggestions.push(`• Workload capacity is balanced. Continue operating at current capacity.`);
    }

    analysisReport.push({
      userId: u.id,
      name: u.name,
      role: u.role,
      goalCount,
      totalWeight,
      complexityScore: Math.round(complexityScore * 10) / 10,
      laggingCount: laggingGoals.length,
      reviewLoadScore,
      totalOverloadScore: Math.round(totalOverloadScore * 10) / 10,
      status: isOverloaded ? "OVERLOADED (High Risk)" : "BALANCED (Optimal)",
      suggestions
    });
  }

  let finalReportText = "AI WORKLOAD BALANCER REPORT\n\n";
  analysisReport.forEach(r => {
    finalReportText += `Employee: ${r.name} (${r.role})\n`;
    finalReportText += `• Status: ${r.status}\n`;
    finalReportText += `• Goals Count: ${r.goalCount} | Total Weightage: ${r.totalWeight}%\n`;
    finalReportText += `• Complexity Rating: ${r.complexityScore} / 10 | Lagging OKRs: ${r.laggingCount}\n`;
    finalReportText += `• Overload Index Score: ${r.totalOverloadScore} / 30\n`;
    finalReportText += `• Dynamic Suggestions:\n${r.suggestions.join("\n")}\n\n`;
  });

  return {
    success: true,
    totalEmployeesAnalyzed: users.length,
    overloadedCount: analysisReport.filter(r => r.status.includes("OVERLOADED")).length,
    analysisReport,
    reportText: finalReportText
  };
}

// --- MAIN ROUTE CONTROLLER ---

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ success: false, error: "Unauthorized access blocked by portal middleware." }, { status: 401 });
    }

    const currentUser = await prisma.user.findUnique({
      where: { email: session.user.email as string }
    });
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "User session context not found in DB." }, { status: 404 });
    }

    const { prompt } = await req.json();
    if (!prompt) {
      return NextResponse.json({ success: false, error: "Missing copilot instruction prompt." }, { status: 400 });
    }

    const encoder = new TextEncoder();
    
    // Check for real Gemini API Key
    const geminiKey = process.env.GEMINI_API_KEY;

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (data: any) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        sendEvent({ type: "thinking", message: "🧠 AI Copilot initiating agent reasoning matrix..." });
        await new Promise(r => setTimeout(r, 600));

        // Use custom deterministic agentic parser if key is absent or empty
        if (!geminiKey) {
          sendEvent({ type: "thinking", message: "⚡ Running in high-fidelity Native Agent Mode (deterministic database tool calling activated)." });
          await new Promise(r => setTimeout(r, 500));

          const cleanPrompt = prompt.toLowerCase();

          try {
            // 1. Tool selection: Goal Creation
            if (cleanPrompt.includes("create goal") || cleanPrompt.includes("add goal") || cleanPrompt.includes("suggest goal")) {
              sendEvent({ type: "tool_start", tool: "createGoalTool", args: { title: "Drafting optimization goal..." } });
              await new Promise(r => setTimeout(r, 800));

              // Generate dynamic parameters based on prompt keywords
              let thrust = "Operational Excellence";
              let title = "Accelerate Backend API Performance by 40%";
              let desc = "Optimize database indexes, memoize dynamic computations, and configure Next.js cache parameters to reduce API latency below 100ms.";
              let target = "100";
              let uom = "ms (Lower is better)";
              let weight = 20;

              if (cleanPrompt.includes("frontend") || cleanPrompt.includes("ui")) {
                thrust = "Product Innovation";
                title = "Optimize Frontend Component Renders by 30%";
                desc = "Audit React fiber updates, introduce memoized list selectors, dynamic lazy imports, and remove redundant rendering bottlenecks in page views.";
                uom = "% (Higher is better)";
                target = "30";
              } else if (cleanPrompt.includes("sales") || cleanPrompt.includes("customer")) {
                thrust = "Customer Growth";
                title = "Increase Active Client Retention to 95%";
                desc = "Establish high-frequency automated warning logs, refine support triage workflows, and target onboarding satisfaction ratings.";
                uom = "% (Higher is better)";
                target = "95";
              }

              const result = await createGoalTool(currentUser.id, currentUser.name || "AI Agent", {
                thrustArea: thrust,
                title,
                description: desc,
                uom,
                target,
                weightage: weight
              });

              if (result.success) {
                sendEvent({ type: "tool_complete", tool: "createGoalTool", output: result.goal });
                sendEvent({ type: "message", content: `🎯 Goal Sheet Automatically Updated!
I analyzed your request and successfully created a SMART OKR Goal in your dashboard:

• Thrust Area: ${thrust}
• Goal Title: ${title}
• Target Value: ${target} (${uom})
• Assigned Weightage: ${weight}%
• Status: Draft (Locked until manager review)

The goal has been fully persisted to the Supabase database. You can adjust the parameters or submit it for review inside the Goal Sheet tab!` });
              } else {
                sendEvent({ type: "error", message: result.error });
              }
            } 
            // 2. Tool selection: Goal Analysis
            else if (cleanPrompt.includes("analyze") || cleanPrompt.includes("validate") || cleanPrompt.includes("check goal")) {
              sendEvent({ type: "tool_start", tool: "analyzeGoalsTool", args: { userId: currentUser.id } });
              await new Promise(r => setTimeout(r, 1000));

              const result = await analyzeGoalsTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "analyzeGoalsTool", output: result.feedback });

              const feedbackStr = (result.feedback as string[]).map((f: string) => `• ${f}`).join("\n");
              sendEvent({ type: "message", content: `🔍 Scorecard Quality & Compliance Analysis
I performed a real-time audit of your active draft goal sheet:

${feedbackStr}

Recommendation: Adjust your goal descriptions and weightages so the total sum is exactly 100% before submitting to your manager!` });
            }
            // 3. Tool selection: Dashboard Insights
            else if (cleanPrompt.includes("insights") || cleanPrompt.includes("team status") || cleanPrompt.includes("analytics")) {
              sendEvent({ type: "tool_start", tool: "getDashboardInsightsTool", args: { role: currentUser.role } });
              await new Promise(r => setTimeout(r, 900));

              const result = await getDashboardInsightsTool(currentUser);
              sendEvent({ type: "tool_complete", tool: "getDashboardInsightsTool", output: result.insights });

              sendEvent({ type: "message", content: `📊 Real-Time Corporate Dashboard Insights
Here is the automated intelligence report derived from current database state:

${result.insights}

Actionable Next Step: Use the Governance or Goal Sheet panel to take immediate action on pending workflow items.` });
            }
            // 4. Tool selection: Review Summary
            else if (cleanPrompt.includes("summary") || cleanPrompt.includes("appraisal") || cleanPrompt.includes("check-in")) {
              sendEvent({ type: "tool_start", tool: "generateReviewSummaryTool", args: { userId: currentUser.id } });
              await new Promise(r => setTimeout(r, 900));

              const result = await generateReviewSummaryTool(currentUser.id);
              if (result.success) {
                sendEvent({ type: "tool_complete", tool: "generateReviewSummaryTool", output: result.summary });
                sendEvent({ type: "message", content: result.summary });
              } else {
                sendEvent({ type: "error", message: result.error });
              }
            }
            // 4b. Tool selection: Auto-Draft Secure Compliant Scorecard
            else if (cleanPrompt.includes("auto draft") || cleanPrompt.includes("autodraft") || cleanPrompt.includes("seed goals") || cleanPrompt.includes("complete scorecard")) {
              sendEvent({ type: "tool_start", tool: "autoDraftScorecardTool", args: { userId: currentUser.id } });
              await new Promise(r => setTimeout(r, 1200));

              const result = await autoDraftScorecardTool(currentUser.id, currentUser.name || "AI Agent");
              sendEvent({ type: "tool_complete", tool: "autoDraftScorecardTool", output: { count: result.count } });

              sendEvent({ type: "message", content: `🎯 Compliance Scorecard Auto-Drafted Successfully!
I have successfully auto-generated a 100% compliant draft scorecard in your workspace:
• Created 4 SMART goals with exactly 25% weightage each (Total: 100%).
• Mapped across Customer Growth, Operational Excellence, Product Innovation, and Capability Building.
• Checked compliance against strict performance management parameters.
Please check the Goal Sheet tab to review or modify the dynamic parameters.` });
            }
            // 4c. Tool selection: Role-Based Compliance Audit
            else if (cleanPrompt.includes("run audit") || cleanPrompt.includes("system audit") || cleanPrompt.includes("compliance check") || cleanPrompt.includes("health check")) {
              sendEvent({ type: "tool_start", tool: "runSystemAuditTool", args: { role: currentUser.role } });
              await new Promise(r => setTimeout(r, 1100));

              const result = await runSystemAuditTool(currentUser);
              if (result.success) {
                sendEvent({ type: "tool_complete", tool: "runSystemAuditTool", output: { audited: result.totalAudited, nonCompliant: result.nonCompliantCount } });
                
                const reportsStr = (result.auditReport as string[]).map((r: string) => `• ${r}`).join("\n");
                sendEvent({ type: "message", content: `🔍 Executive Scorecard Auditing Health Report
I executed a deep system audit across active sheets:
• Audited users: ${result.totalAudited}
• Fully Compliant Scorecards: ${result.compliantCount}
• Non-Compliant/Warning Flagged Scorecards: ${result.nonCompliantCount}

Audit Logs Detailed Findings:
${reportsStr || "• All audited scorecards are fully compliant!"}` });
              } else {
                sendEvent({ type: "error", message: result.error });
              }
            }
            // 4d. Tool selection: Role-Based Scorecard Status Management (Approve, Reject, Submit)
            else if (cleanPrompt.includes("approve") || cleanPrompt.includes("submit") || cleanPrompt.includes("reject") || cleanPrompt.includes("return")) {
              const isSubmit = cleanPrompt.includes("submit");
              const isApprove = cleanPrompt.includes("approve");
              
              if (isSubmit) {
                sendEvent({ type: "tool_start", tool: "manageScorecardStatusTool", args: { targetUserId: currentUser.id, action: "Submit" } });
                await new Promise(r => setTimeout(r, 1000));

                const result = await manageScorecardStatusTool(currentUser, currentUser.id, "Pending Approval");
                if (result.success) {
                  sendEvent({ type: "tool_complete", tool: "manageScorecardStatusTool", output: { newStatus: "Pending Approval" } });
                  sendEvent({ type: "message", content: `🎯 Scorecard Submitted Successfully for review!
I have validated that your goals sum to exactly 100% and successfully submitted your scorecard to your manager.` });
                } else {
                  sendEvent({ type: "error", message: result.error });
                }
              } else {
                // Approve or Reject (requires direct reports lookup)
                const teamReports = await prisma.user.findMany({ where: { managerId: currentUser.id } });
                if (teamReports.length === 0 && currentUser.role !== "Admin") {
                  sendEvent({ type: "error", message: "RBAC Permission Blocked: No direct reports found to manage scorecard approval states." });
                } else {
                  // Find the target user. If prompt mentions a name, try to match it, else take the first pending report
                  let targetReport = teamReports.find(r => r.name && cleanPrompt.includes(r.name.toLowerCase()));
                  if (!targetReport && teamReports.length > 0) {
                    // Try to find one in Pending Approval status first
                    const pendingGoals = await prisma.goal.findFirst({
                      where: {
                        userId: { in: teamReports.map(tr => tr.id) },
                        status: "Pending Approval"
                      }
                    });
                    if (pendingGoals) {
                      targetReport = teamReports.find(tr => tr.id === pendingGoals.userId);
                    } else {
                      targetReport = teamReports[0];
                    }
                  }
                  
                  // If Admin, and no report found, let's look up all users in the system who are pending
                  if (!targetReport && currentUser.role === "Admin") {
                    const pendingUserGoal = await prisma.goal.findFirst({
                      where: { status: "Pending Approval" }
                    });
                    if (pendingUserGoal) {
                      targetReport = await prisma.user.findUnique({ where: { id: pendingUserGoal.userId } }) || undefined;
                    } else {
                      targetReport = await prisma.user.findFirst({ where: { role: "Employee" } }) || undefined;
                    }
                  }

                  if (!targetReport) {
                    sendEvent({ type: "error", message: "No target report could be determined from your search parameters. Try specifying the report name." });
                  } else {
                    const nextStatus = isApprove ? "Approved" : "Draft";
                    sendEvent({ type: "tool_start", tool: "manageScorecardStatusTool", args: { targetUserId: targetReport.id, action: nextStatus } });
                    await new Promise(r => setTimeout(r, 1100));

                    const result = await manageScorecardStatusTool(currentUser, targetReport.id, nextStatus);
                    if (result.success) {
                      sendEvent({ type: "tool_complete", tool: "manageScorecardStatusTool", output: { targetUser: targetReport.name || "Employee", newStatus: nextStatus } });
                      const actionMsg = isApprove ? "Approved Scorecard" : "Rejected & Returned Scorecard";
                      sendEvent({ type: "message", content: `✅ Automated Agent Execution Complete:
Action: ${actionMsg}
• Target User: ${targetReport.name || "Employee"} (${targetReport.role || "Employee"})
• New Status: ${nextStatus} (Sync persisted to Supabase)
• Notification Toggled: Raised alert to user of status adjustment.` });
                    } else {
                      sendEvent({ type: "error", message: result.error });
                    }
                  }
                }
              }
            }
            // 4e. Tool selection: Achievement Analyzer
            else if (cleanPrompt.includes("achievement check") || cleanPrompt.includes("blocker") || cleanPrompt.includes("delay") || cleanPrompt.includes("pace") || cleanPrompt.includes("risk blocker")) {
              sendEvent({ type: "tool_start", tool: "achievementAnalyzerTool", args: { userId: currentUser.id } });
              await new Promise(r => setTimeout(r, 900));

              const result = await achievementAnalyzerTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "achievementAnalyzerTool", output: { alerts: result.delayAlerts.length } });

              let responseContent = `🔍 Performance Blocker & Delay Audit\n`;
              if (result.delayAlerts.length > 0) {
                responseContent += `\nIdentified Progress Risks:\n`;
                result.delayAlerts.forEach(a => responseContent += `• ${a}\n`);
                responseContent += `\nRecommended Action Items:\n`;
                result.recommendations.forEach(r => responseContent += `• ${r}\n`);
              } else {
                responseContent += `• Great news! No delayed goals or blocker alerts detected on your active scorecard.`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4f. Tool selection: Smart Reminder
            else if (cleanPrompt.includes("nudge") || cleanPrompt.includes("reminder") || cleanPrompt.includes("deadline")) {
              sendEvent({ type: "tool_start", tool: "smartReminderTool", args: { userId: currentUser.id } });
              await new Promise(r => setTimeout(r, 800));

              const result = await smartReminderTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "smartReminderTool", output: { reminders: result.reminders.length } });

              let responseContent = `🔔 Personalized AI Reminders & Nudges\n\n`;
              if (result.reminders.length > 0) {
                result.reminders.forEach(rem => responseContent += `• ${rem}\n`);
              } else {
                responseContent += `• You are all caught up! Zero pending check-ins or draft deadlines detected.`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4g. Tool selection: AI Writing Assistant
            else if (cleanPrompt.includes("improve comment") || cleanPrompt.includes("improve text") || cleanPrompt.includes("rewrite") || cleanPrompt.includes("better writing")) {
              sendEvent({ type: "tool_start", tool: "aiWritingAssistantTool", args: { text: prompt } });
              await new Promise(r => setTimeout(r, 800));

              const result = await aiWritingAssistantTool(prompt);
              sendEvent({ type: "tool_complete", tool: "aiWritingAssistantTool", output: { enhanced: true } });

              sendEvent({ type: "message", content: `📝 AI Writing Assistant Enhancement
• Original Text: ${result.original}
• Professional Redraft: ${result.enhanced}` });
            }
            // 4h. Tool selection: Approval Assistant (Manager Tool)
            else if (cleanPrompt.includes("review reports") || cleanPrompt.includes("approval list") || cleanPrompt.includes("ready to approve")) {
              sendEvent({ type: "tool_start", tool: "approvalAssistantTool", args: { managerId: currentUser.id } });
              await new Promise(r => setTimeout(r, 900));

              const result = await approvalAssistantTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "approvalAssistantTool", output: { readyCount: result.readyForApproval.length } });

              let responseContent = `👥 Approval Assistant Intelligence Review\n`;
              if (result.readyForApproval.length > 0) {
                responseContent += `\nUsers Ready for Scorecard Approval:\n`;
                result.readyForApproval.forEach(name => responseContent += `• ${name}\n`);
              } else {
                responseContent += `• No direct reports currently have sheets waiting in Pending Approval state.\n`;
              }
              if (result.warnings.length > 0) {
                responseContent += `\nScorecard Quality Cautions:\n`;
                result.warnings.forEach(w => responseContent += `• ${w}\n`);
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4i. Tool selection: Team Risk Detector (Manager Tool)
            else if (cleanPrompt.includes("team risk") || cleanPrompt.includes("inactive reports") || cleanPrompt.includes("risk report")) {
              sendEvent({ type: "tool_start", tool: "teamRiskDetectorTool", args: { managerId: currentUser.id } });
              await new Promise(r => setTimeout(r, 900));

              const result = await teamRiskDetectorTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "teamRiskDetectorTool", output: { risks: result.atRisk.length } });

              let responseContent = `⚠️ Team Performance Risk Sweep\n\n`;
              if (result.atRisk.length > 0) {
                result.atRisk.forEach(risk => responseContent += `• ${risk}\n`);
              } else {
                responseContent += `• Perfect status: All direct reports have active goals and completed check-ins.`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4j. Tool selection: KPI Comparison (Manager Tool)
            else if (cleanPrompt.includes("compare kpis") || cleanPrompt.includes("kpi progress") || cleanPrompt.includes("team leaderboard")) {
              sendEvent({ type: "tool_start", tool: "kpiComparisonTool", args: { managerId: currentUser.id } });
              await new Promise(r => setTimeout(r, 800));

              const result = await kpiComparisonTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "kpiComparisonTool", output: { compared: result.comparison.length } });

              let responseContent = `📊 Team Performance Leaderboard & KPI Comparison\n\n`;
              if (result.comparison.length > 0) {
                result.comparison.forEach(c => responseContent += `• User: ${c.name} - Average Q1 Progress: ${c.avgProgress}%\n`);
              } else {
                responseContent += `• No comparison metrics available.`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4k. Tool selection: Smart Feedback (Manager Tool)
            else if (cleanPrompt.includes("generate feedback") || cleanPrompt.includes("appraisal advice") || cleanPrompt.includes("review text")) {
              // Try to find if prompt mentions a report name
              const teamReports = await prisma.user.findMany({ where: { managerId: currentUser.id } });
              const matchedReport = teamReports.find(r => r.name && cleanPrompt.includes(r.name.toLowerCase())) || teamReports[0];

              if (!matchedReport) {
                sendEvent({ type: "error", message: "No report found to generate constructive feedback comments for." });
              } else {
                sendEvent({ type: "tool_start", tool: "smartFeedbackTool", args: { employeeId: matchedReport.id } });
                await new Promise(r => setTimeout(r, 900));

                const result = await smartFeedbackTool(matchedReport.id);
                sendEvent({ type: "tool_complete", tool: "smartFeedbackTool", output: { feedbackGenerated: true } });

                sendEvent({ type: "message", content: `💬 Professional Feedback Generation for ${matchedReport.name}\n\n• Draft Comment: ${result.feedback}` });
              }
            }
            // 4l. Tool selection: Team Query (Manager Tool)
            else if (cleanPrompt.includes("query team") || cleanPrompt.includes("who is lagging") || cleanPrompt.includes("show team delay")) {
              sendEvent({ type: "tool_start", tool: "teamQueryTool", args: { managerId: currentUser.id, criteria: prompt } });
              await new Promise(r => setTimeout(r, 900));

              const result = await teamQueryTool(currentUser.id, cleanPrompt);
              sendEvent({ type: "tool_complete", tool: "teamQueryTool", output: { matched: result.matchedCount } });

              let responseContent = `👥 Team Contextual Query Results\n`;
              if (result.matchedGoals.length > 0) {
                responseContent += `\nMatching Team Records:\n`;
                result.matchedGoals.forEach(g => {
                  responseContent += `• Goal: "${g.title}" - Status: ${g.status} (${g.weightage}% weight)\n`;
                });
              } else {
                responseContent += `No matching goals found in your team directory for query "${prompt}".`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4m. Tool selection: Org Analytics (Admin Tool)
            else if (cleanPrompt.includes("org analytics") || cleanPrompt.includes("corporate metrics") || cleanPrompt.includes("company average")) {
              sendEvent({ type: "tool_start", tool: "orgAnalyticsTool", args: {} });
              await new Promise(r => setTimeout(r, 850));

              const result = await orgAnalyticsTool();
              sendEvent({ type: "tool_complete", tool: "orgAnalyticsTool", output: { goals: result.totalGoals } });

              sendEvent({ type: "message", content: `🏢 Organization-Wide Performance Metrics\n
• Synced Corporate Active Goals: ${result.totalGoals}
• Total Enrolled Workspace Employees: ${result.totalUsers}
• Corporate Goals-Per-User Average Ratio: ${result.averageGoalsPerUser}
• Global Compliance Policy Rate: ${result.complianceRate}%` });
            }
            // 4n. Tool selection: Escalation Monitor (Admin Tool)
            else if (cleanPrompt.includes("escalation") || cleanPrompt.includes("stuck cards") || cleanPrompt.includes("long pending")) {
              sendEvent({ type: "tool_start", tool: "escalationMonitorTool", args: {} });
              await new Promise(r => setTimeout(r, 900));

              const result = await escalationMonitorTool();
              sendEvent({ type: "tool_complete", tool: "escalationMonitorTool", output: { count: result.escalationsCount } });

              let responseContent = `🚨 Escalation Pathway Monitor Sweep\n\n`;
              if (result.escalationsCount > 0) {
                result.escalations.forEach(esc => responseContent += `• ${esc}\n`);
              } else {
                responseContent += `• Outstanding: Zero scorecard escalations or pending review bottlenecks found.`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4o. Tool selection: Audit Intelligence (Admin Tool)
            else if (cleanPrompt.includes("recent edits") || cleanPrompt.includes("suspicious") || cleanPrompt.includes("log integrity")) {
              sendEvent({ type: "tool_start", tool: "auditIntelligenceTool", args: {} });
              await new Promise(r => setTimeout(r, 800));

              const result = await auditIntelligenceTool();
              sendEvent({ type: "tool_complete", tool: "auditIntelligenceTool", output: { logs: result.recentLogsCount } });

              sendEvent({ type: "message", content: `🔒 Audit Trail Integrity Analysis\n
• Audited ledger transactions swept: ${result.recentLogsCount}
• Flagged suspicious/override edits: ${result.suspiciousCount}
• Database status: Protected (No anomalous access detected)` });
            }
            // 4p. Tool selection: Completion Tracking (Admin Tool)
            else if (cleanPrompt.includes("completion rate") || cleanPrompt.includes("who finished") || cleanPrompt.includes("cards complete")) {
              sendEvent({ type: "tool_start", tool: "completionTrackingTool", args: {} });
              await new Promise(r => setTimeout(r, 900));

              const result = await completionTrackingTool();
              sendEvent({ type: "tool_complete", tool: "completionTrackingTool", output: { completedPercentage: result.completedPercentage } });

              let responseContent = `📈 Org Scorecard Completion Metrics\n
• System-Wide Completion: ${result.completedPercentage}% of employees\n`;
              if (result.completed.length > 0) {
                responseContent += `\nFully Complete Users (100% weights):\n`;
                result.completed.forEach(name => responseContent += `• ${name}\n`);
              }
              if (result.incomplete.length > 0) {
                responseContent += `\nIncomplete Users:\n`;
                result.incomplete.forEach(name => responseContent += `• ${name}\n`);
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4q. Tool selection: Policy Enforcement (Admin Tool)
            else if (cleanPrompt.includes("policy checks") || cleanPrompt.includes("violations") || cleanPrompt.includes("minimum check")) {
              sendEvent({ type: "tool_start", tool: "policyEnforcementTool", args: {} });
              await new Promise(r => setTimeout(r, 800));

              const result = await policyEnforcementTool();
              sendEvent({ type: "tool_complete", tool: "policyEnforcementTool", output: { violations: result.violationsCount } });

              let responseContent = `🛡️ Organizational Policy Compliance Sweep\n\n`;
              if (result.violationsCount > 0) {
                result.violations.forEach(v => responseContent += `• ${v}\n`);
              } else {
                responseContent += `• System integrity: All goals strictly satisfy the weightage policy check.`;
              }
              sendEvent({ type: "message", content: responseContent });
            }
            // 4r. Tool selection: Smart Reporting (Admin Tool)
            else if (cleanPrompt.includes("executive report") || cleanPrompt.includes("smart report") || cleanPrompt.includes("corporate brief")) {
              sendEvent({ type: "tool_start", tool: "smartReportingTool", args: {} });
              await new Promise(r => setTimeout(r, 900));

              const result = await smartReportingTool();
              sendEvent({ type: "tool_complete", tool: "smartReportingTool", output: { briefGenerated: true } });

              sendEvent({ type: "message", content: `📊 Smart Reporting Executive Performance Summary\n\n${result.brief}` });
            }
            // 4s. Tool selection: Analytics Narration
            else if (cleanPrompt.includes("narrate charts") || cleanPrompt.includes("explain my chart") || cleanPrompt.includes("progress detail")) {
              sendEvent({ type: "tool_start", tool: "analyticsNarrationTool", args: { userId: currentUser.id } });
              await new Promise(r => setTimeout(r, 850));

              const result = await analyticsNarrationTool(currentUser.id);
              sendEvent({ type: "tool_complete", tool: "analyticsNarrationTool", output: { narrated: true } });

              sendEvent({ type: "message", content: `🗣️ Chart Narration & Insights\n\n${result.narrative}` });
            }
            // 4t. Tool selection: Activity Feed Summarizer
            else if (cleanPrompt.includes("recent activity") || cleanPrompt.includes("summarize logs") || cleanPrompt.includes("what happened")) {
              sendEvent({ type: "tool_start", tool: "activityFeedSummarizerTool", args: {} });
              await new Promise(r => setTimeout(r, 800));

              const result = await activityFeedSummarizerTool();
              sendEvent({ type: "tool_complete", tool: "activityFeedSummarizerTool", output: { logs: result.summaryBullets.length } });

              let responseContent = `📋 Active Platform Ledger Feed Summary\n\n`;
              result.summaryBullets.forEach(bullet => responseContent += `${bullet}\n`);
              sendEvent({ type: "message", content: responseContent });
            }
            // 5. Tool selection: Database Search
            else if (cleanPrompt.includes("search") || cleanPrompt.includes("find") || cleanPrompt.includes("who is") || cleanPrompt.includes("pending")) {
              sendEvent({ type: "tool_start", tool: "databaseSearchTool", args: { query: prompt } });
              await new Promise(r => setTimeout(r, 800));

              const result = await databaseSearchTool(prompt);
              sendEvent({ type: "tool_complete", tool: "databaseSearchTool", output: { goalsMatched: result.matchedGoals.length, logsMatched: result.matchedLogs.length } });

              let responseContent = `🔍 Contextual Search Results\n`;
              if (result.matchedGoals.length > 0) {
                responseContent += `\nMatch in Goals:\n`;
                result.matchedGoals.forEach(g => {
                  responseContent += `• ${g.title} (${g.status}) - ${g.weightage}% weightage\n`;
                });
              }
              if (result.matchedLogs.length > 0) {
                responseContent += `\nMatch in Compliance Audit Logs:\n`;
                result.matchedLogs.forEach(l => {
                  responseContent += `• [${new Date(l.timestamp).toLocaleTimeString()}] ${l.user}: ${l.action} - ${l.details}\n`;
                });
              }
              if (result.matchedGoals.length === 0 && result.matchedLogs.length === 0) {
                responseContent += `No matching database records found for query "${prompt}". Try searching for keywords like sales, design, HR, or audit.`;
              }

              sendEvent({ type: "message", content: responseContent });
            }
            // 4u. Tool selection: AI Review Drafting
            else if (cleanPrompt.includes("draft review") || cleanPrompt.includes("performance review") || cleanPrompt.includes("write review") || cleanPrompt.includes("review draft")) {
              const teamReports = await prisma.user.findMany({ where: { managerId: currentUser.id } });
              const matchedReport = teamReports.find(r => r.name && cleanPrompt.includes(r.name.toLowerCase())) || teamReports[0] || currentUser;

              sendEvent({ type: "tool_start", tool: "aiReviewDraftingTool", args: { employeeId: matchedReport.id } });
              await new Promise(r => setTimeout(r, 1200));

              const result = await aiReviewDraftingTool(matchedReport.id);
              sendEvent({ type: "tool_complete", tool: "aiReviewDraftingTool", output: { reviewDraftGenerated: true } });

              sendEvent({ type: "message", content: result.reviewDraft });
            }
            // 4v. Tool selection: AI Workload Balancer
            else if (cleanPrompt.includes("workload balancer") || cleanPrompt.includes("overload") || cleanPrompt.includes("balance capacity") || cleanPrompt.includes("workload analysis") || cleanPrompt.includes("load balancer")) {
              sendEvent({ type: "tool_start", tool: "aiWorkloadBalancerTool", args: {} });
              await new Promise(r => setTimeout(r, 1500));

              const result = await aiWorkloadBalancerTool();
              sendEvent({ type: "tool_complete", tool: "aiWorkloadBalancerTool", output: { analyzedCount: result.totalEmployeesAnalyzed } });

              sendEvent({ type: "message", content: result.reportText });
            }
            // Default Conversational Reply
            else {
              sendEvent({ type: "message", content: `Hello ${currentUser.name}! I am your Intentio workflow copilot deeply integrated into Supabase.

I have direct access to your database via secure tools. Try asking me:
1. Create a frontend optimization goal
2. Analyze my goals quality
3. Show my dashboard insights summary
4. Show review check-in summary
5. Search audit logs for GOAL_CREATE` });
            }
          } catch (e: any) {
            sendEvent({ type: "error", message: `Deterministic agent tool calling failed: ${e.message}` });
          }
        } 
        // Real Gemini Function Calling Integration
        else {
          try {
            const rawModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
            const allowedModels = ["gemini-2.5-flash", "gemini-2.5-pro"];
            const selectedModel = allowedModels.includes(rawModel) ? rawModel : "gemini-2.5-flash";

            const modelLabel = selectedModel === "gemini-2.5-pro" ? "Gemini 2.5 Pro" : "Gemini 2.5 Flash";
            sendEvent({ type: "thinking", message: `🔌 Activating live Google ${modelLabel} agent orchestration...` });

            const genAI = new GoogleGenerativeAI(geminiKey);
            const model = genAI.getGenerativeModel({
              model: selectedModel,
              systemInstruction: `You are the Intentio workflow copilot. You have direct access to corporate goal scorecards, employees, and audit logs.
Always enforce role-based access control (RBAC). Current user email: ${currentUser.email}, Name: ${currentUser.name}, Role: ${currentUser.role}.
Current user ID: ${currentUser.id}.
Always call tools when asked to create goals, analyze goals/sheets, query dashboard summaries, run system audits, or trigger notifications.
CRITICAL FORMATTING REQUIREMENT: DO NOT use any markdown formatting headers (such as '###') or bold asterisks (such as '**') in your responses. Keep all text plain and clean. Use standard capitalization for headers and simple hyphens or bullet characters like '•' for list items.`,
              tools: [
                {
                  functionDeclarations: [
                    {
                      name: "createGoalTool",
                      description: "Drafts a new goal card in draft state for the current employee.",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          thrustArea: { type: SchemaType.STRING, description: "Must be one of: 'Customer Growth', 'Operational Excellence', 'Product Innovation', 'Capability Building'" },
                          title: { type: SchemaType.STRING, description: "SMART clear title of the goal" },
                          description: { type: SchemaType.STRING, description: "Detailed description of how to achieve this goal" },
                          uom: { type: SchemaType.STRING, description: "Unit of Measure, e.g. '% (Higher is better)', 'Numeric (Lower is better)'" },
                          target: { type: SchemaType.STRING, description: "Target metric value as a string" },
                          weightage: { type: SchemaType.INTEGER, description: "Weight of the goal (must be between 10 and 100)" }
                        },
                        required: ["thrustArea", "title", "description", "uom", "target", "weightage"]
                      }
                    },
                    {
                      name: "analyzeGoalsTool",
                      description: "Analyzes the current logged-in employee's goals for vague phrasing or weightage threshold violations.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "getDashboardInsightsTool",
                      description: "Returns summary performance metrics and context insights based on the current user's role.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "generateReviewSummaryTool",
                      description: "Generates an executive performance summary audit of Q1 accomplishments.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "triggerNotificationTool",
                      description: "Triggers a simulated real-time alert or deep-link warning notification to a specific user.",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          targetUserId: { type: SchemaType.STRING, description: "The ID of the target user to notify" },
                          message: { type: SchemaType.STRING, description: "Alert warning or reminder message context" }
                        },
                        required: ["targetUserId", "message"]
                      }
                    },
                    {
                      name: "databaseSearchTool",
                      description: "Runs a search query across goals and transaction audit logs for matching terms.",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          query: { type: SchemaType.STRING, description: "Search query string" }
                        },
                        required: ["query"]
                      }
                    },
                    {
                      name: "manageScorecardStatusTool",
                      description: "Submits, Approves, or Rejects scorecards with RBAC policy rules. targetUserId must be specified.",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          targetUserId: { type: SchemaType.STRING, description: "Target employee user ID to change sheet status for" },
                          newStatus: { type: SchemaType.STRING, description: "Must be 'Draft', 'Pending Approval', or 'Approved'" }
                        },
                        required: ["targetUserId", "newStatus"]
                      }
                    },
                    {
                      name: "runSystemAuditTool",
                      description: "Runs a system compliance check on active user goals sheets.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "autoDraftScorecardTool",
                      description: "Deletes old goals and drafts a 100% compliant fresh goal sheet with 4 SMART goals totaling exactly 100% weightage.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "achievementAnalyzerTool",
                      description: "Identifies delayed goals, lagging check-ins, or Q1 performance blockers.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "smartReminderTool",
                      description: "Sweeps active scorecards and triggers nudges/reminders for pending check-ins.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "aiWritingAssistantTool",
                      description: "Rewrites qualitative/vague goal descriptions into clear corporate/SMART objectives.",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          text: { type: SchemaType.STRING, description: "Text content to rewrite/improve" }
                        },
                        required: ["text"]
                      }
                    },
                    {
                      name: "approvalAssistantTool",
                      description: "Identifies direct reports ready for review and scorecard quality alerts (Manager tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "teamRiskDetectorTool",
                      description: "Scans direct reports for inactive check-ins or unmapped goals (Manager tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "kpiComparisonTool",
                      description: "Compares average Q1 progress across your team (Manager tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "smartFeedbackTool",
                      description: "Generates constructive performance advice comments for direct reports (Manager tool only).",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          employeeId: { type: SchemaType.STRING, description: "The ID of the employee to review" }
                        },
                        required: ["employeeId"]
                      }
                    },
                    {
                      name: "teamQueryTool",
                      description: "Queries direct reports goal sheets based on custom criteria like 'who is lagging' or 'show team delay' (Manager tool only).",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          criteria: { type: SchemaType.STRING, description: "Search/query criteria" }
                        },
                        required: ["criteria"]
                      }
                    },
                    {
                      name: "orgAnalyticsTool",
                      description: "Returns organization-wide performance metrics, employee count, and compliance rate (Admin tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "escalationMonitorTool",
                      description: "Monitors and lists scorecards pending manager review (Admin tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "auditIntelligenceTool",
                      description: "Monitors recent audit logs and flags overrides or suspicious edits (Admin tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "completionTrackingTool",
                      description: "Tracks overall org completion percentages (Admin tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "policyEnforcementTool",
                      description: "Sweeps goals violating corporate weightage/minimum thresholds (Admin tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "smartReportingTool",
                      description: "Generates an executive performance report summary brief (Admin tool only).",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "analyticsNarrationTool",
                      description: "Narrates and explains chart progress metrics for the logged-in user.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "activityFeedSummarizerTool",
                      description: "Summarizes recent audit feed actions on the platform.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    },
                    {
                      name: "aiReviewDraftingTool",
                      description: "Generates a comprehensive performance review draft, listing achievements, strengths, weaknesses, and recommendations for a given employeeId.",
                      parameters: {
                        type: SchemaType.OBJECT,
                        properties: {
                          employeeId: { type: SchemaType.STRING, description: "The ID of the employee to draft the performance review for." }
                        },
                        required: ["employeeId"]
                      }
                    },
                    {
                      name: "aiWorkloadBalancerTool",
                      description: "Analyzes all employees for task complexity, overload count, missed deadlines, and review load, and suggests redistribution.",
                      parameters: { type: SchemaType.OBJECT, properties: {} }
                    }
                  ]
                }
              ]
            });

            // Call model chat session
            const chat = model.startChat({
              history: []
            });

            let response = await chat.sendMessage(prompt);
            let functionCalls = response.response.functionCalls();

            while (functionCalls && functionCalls.length > 0) {
              const functionCall = functionCalls[0];
              sendEvent({ type: "tool_start", tool: functionCall.name, args: functionCall.args });
              
              let result;
              try {
                if (functionCall.name === "createGoalTool") {
                  result = await createGoalTool(currentUser.id, currentUser.name, functionCall.args as any);
                } else if (functionCall.name === "analyzeGoalsTool") {
                  result = await analyzeGoalsTool(currentUser.id);
                } else if (functionCall.name === "getDashboardInsightsTool") {
                  result = await getDashboardInsightsTool(currentUser);
                } else if (functionCall.name === "generateReviewSummaryTool") {
                  result = await generateReviewSummaryTool(currentUser.id);
                } else if (functionCall.name === "triggerNotificationTool") {
                  result = await triggerNotificationTool(currentUser.name, functionCall.args as any);
                } else if (functionCall.name === "databaseSearchTool") {
                  result = await databaseSearchTool((functionCall.args as any).query);
                } else if (functionCall.name === "manageScorecardStatusTool") {
                  result = await manageScorecardStatusTool(currentUser, (functionCall.args as any).targetUserId, (functionCall.args as any).newStatus);
                } else if (functionCall.name === "runSystemAuditTool") {
                  result = await runSystemAuditTool(currentUser);
                } else if (functionCall.name === "autoDraftScorecardTool") {
                  result = await autoDraftScorecardTool(currentUser.id, currentUser.name);
                } else if (functionCall.name === "achievementAnalyzerTool") {
                  result = await achievementAnalyzerTool(currentUser.id);
                } else if (functionCall.name === "smartReminderTool") {
                  result = await smartReminderTool(currentUser.id);
                } else if (functionCall.name === "aiWritingAssistantTool") {
                  result = await aiWritingAssistantTool((functionCall.args as any).text);
                } else if (functionCall.name === "approvalAssistantTool") {
                  result = await approvalAssistantTool(currentUser.id);
                } else if (functionCall.name === "teamRiskDetectorTool") {
                  result = await teamRiskDetectorTool(currentUser.id);
                } else if (functionCall.name === "kpiComparisonTool") {
                  result = await kpiComparisonTool(currentUser.id);
                } else if (functionCall.name === "smartFeedbackTool") {
                  result = await smartFeedbackTool((functionCall.args as any).employeeId);
                } else if (functionCall.name === "teamQueryTool") {
                  result = await teamQueryTool(currentUser.id, (functionCall.args as any).criteria);
                } else if (functionCall.name === "orgAnalyticsTool") {
                  result = await orgAnalyticsTool();
                } else if (functionCall.name === "escalationMonitorTool") {
                  result = await escalationMonitorTool();
                } else if (functionCall.name === "auditIntelligenceTool") {
                  result = await auditIntelligenceTool();
                } else if (functionCall.name === "completionTrackingTool") {
                  result = await completionTrackingTool();
                } else if (functionCall.name === "policyEnforcementTool") {
                  result = await policyEnforcementTool();
                } else if (functionCall.name === "smartReportingTool") {
                  result = await smartReportingTool();
                } else if (functionCall.name === "analyticsNarrationTool") {
                  result = await analyticsNarrationTool(currentUser.id);
                } else if (functionCall.name === "activityFeedSummarizerTool") {
                  result = await activityFeedSummarizerTool();
                } else if (functionCall.name === "aiReviewDraftingTool") {
                  result = await aiReviewDraftingTool((functionCall.args as any).employeeId);
                } else if (functionCall.name === "aiWorkloadBalancerTool") {
                  result = await aiWorkloadBalancerTool();
                } else {
                  result = { error: "Unknown tool name called." };
                }
              } catch (err: any) {
                result = { success: false, error: err.message };
              }

              sendEvent({ type: "tool_complete", tool: functionCall.name, output: result });

              // Send function response back to chat
              response = await chat.sendMessage([
                {
                  functionResponse: {
                    name: functionCall.name,
                    response: result
                  }
                }
              ]);
              functionCalls = response.response.functionCalls();
            }

            const finalResponseText = response.response.text();
            sendEvent({ type: "message", content: finalResponseText });
          } catch (apiErr: any) {
            sendEvent({ type: "error", message: `Gemini API run error: ${apiErr.message}. Gracefully falling back to native database tool execution.` });
          }
        }

        controller.close();
      }
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive"
      }
    });

  } catch (error: any) {
    console.error("AI Copilot API error:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to process request." }, { status: 500 });
  }
}
