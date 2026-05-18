import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";

async function main() {
  console.log("🌱 Seeding direct MongoDB database...");

  // ── Departments ─────────────────────────────────────────────────────────────
  const deptSales = await prisma.department.upsert({
    where: { name: "Sales & Strategy" },
    update: {},
    create: { name: "Sales & Strategy" },
  });
  const deptProduct = await prisma.department.upsert({
    where: { name: "Product & Design" },
    update: {},
    create: { name: "Product & Design" },
  });
  const deptEng = await prisma.department.upsert({
    where: { name: "Engineering" },
    update: {},
    create: { name: "Engineering" },
  });
  const deptHR = await prisma.department.upsert({
    where: { name: "Human Resources" },
    update: {},
    create: { name: "Human Resources" },
  });

  console.log("✅ Departments created");

  // ── Global Settings ──────────────────────────────────────────────────────────
  await prisma.settings.upsert({
    where: { id: "global_settings" },
    update: {},
    create: {
      id: "global_settings",
      activeCycle: "Q1 Check-in",
      escalationGraceDays: { submission: 10, approval: 7, checkin: 15 },
    },
  });
  console.log("✅ Settings configured");

  // ── Users ────────────────────────────────────────────────────────────────────
  const defaultPassword = await bcrypt.hash("Intentio@2026", 12);

  // Simple Test Users (Requested by user)
  const testAdmin = await prisma.user.upsert({
    where: { email: "admin@test.com" },
    update: {},
    create: {
      name: "Admin Tester",
      email: "admin@test.com",
      passwordHash: defaultPassword,
      role: "Admin",
      title: "Lead Administrator",
      departmentId: deptHR.id,
      adAvatar: "AT",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  const testManager = await prisma.user.upsert({
    where: { email: "manager@test.com" },
    update: {},
    create: {
      name: "Manager Tester",
      email: "manager@test.com",
      passwordHash: defaultPassword,
      role: "Manager",
      title: "Strategic VP",
      departmentId: deptSales.id,
      managerId: testAdmin.id,
      managerName: "Admin Tester",
      adAvatar: "MT",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  const testEmployee = await prisma.user.upsert({
    where: { email: "employee@test.com" },
    update: {},
    create: {
      name: "Employee Tester",
      email: "employee@test.com",
      passwordHash: defaultPassword,
      role: "Employee",
      title: "Senior Product Associate",
      departmentId: deptSales.id,
      managerId: testManager.id,
      managerName: "Manager Tester",
      adAvatar: "ET",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  // Admin
  const alice = await prisma.user.upsert({
    where: { email: "alice.vance@intentio.com" },
    update: {},
    create: {
      name: "Alice Vance",
      email: "alice.vance@intentio.com",
      passwordHash: defaultPassword,
      role: "Admin",
      title: "Chief Human Resources Officer",
      departmentId: deptHR.id,
      adAvatar: "AV",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  // Managers
  const john = await prisma.user.upsert({
    where: { email: "john.connor@intentio.com" },
    update: {},
    create: {
      name: "John Connor",
      email: "john.connor@intentio.com",
      passwordHash: defaultPassword,
      role: "Manager",
      title: "VP of Sales & Strategy",
      departmentId: deptSales.id,
      managerId: alice.id,
      managerName: "Alice Vance",
      adAvatar: "JC",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  const sarah_j = await prisma.user.upsert({
    where: { email: "sarah.jenkins@intentio.com" },
    update: {},
    create: {
      name: "Sarah Jenkins",
      email: "sarah.jenkins@intentio.com",
      passwordHash: defaultPassword,
      role: "Manager",
      title: "Director of Product",
      departmentId: deptProduct.id,
      managerId: alice.id,
      managerName: "Alice Vance",
      adAvatar: "SJ",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  // Employees
  const sarah_c = await prisma.user.upsert({
    where: { email: "sarah.connor@intentio.com" },
    update: {},
    create: {
      name: "Sarah Connor",
      email: "sarah.connor@intentio.com",
      passwordHash: defaultPassword,
      role: "Employee",
      title: "Senior Sales Executive",
      departmentId: deptSales.id,
      managerId: john.id,
      managerName: "John Connor",
      adAvatar: "SC",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  const david = await prisma.user.upsert({
    where: { email: "david.miller@intentio.com" },
    update: {},
    create: {
      name: "David Miller",
      email: "david.miller@intentio.com",
      passwordHash: defaultPassword,
      role: "Employee",
      title: "UX Designer",
      departmentId: deptProduct.id,
      managerId: john.id,
      managerName: "John Connor",
      adAvatar: "DM",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  const elena = await prisma.user.upsert({
    where: { email: "elena.rostova@intentio.com" },
    update: {},
    create: {
      name: "Elena Rostova",
      email: "elena.rostova@intentio.com",
      passwordHash: defaultPassword,
      role: "Employee",
      title: "Lead Backend Architect",
      departmentId: deptEng.id,
      managerId: sarah_j.id,
      managerName: "Sarah Jenkins",
      adAvatar: "ER",
      timezone: "GMT+5:30",
      notificationPreferences: { email: true, teams: true },
    },
  });

  console.log("✅ Users seeded");

  // ── Goals ────────────────────────────────────────────────────────────────────
  await prisma.goal.upsert({
    where: { id: "goal_test_1" },
    update: {},
    create: {
      id: "goal_test_1",
      userId: sarah_c.id,
      thrustArea: "Sales Leadership",
      title: "Expand enterprise accounts portfolio by 25%",
      description: "Secure 5 new Tier-1 retail logistics enterprise client contracts, generating an incremental $1.2M in annual recurring revenue.",
      uom: "% (Higher is better)",
      target: "100",
      weightage: 40,
      status: "Approved",
      achievements: {
        "Q1 Check-in": { actual: "85", date: "2026-03-31", status: "On Track", calculatedProgress: 85 },
        "Q2 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q3 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q4 Check-in": { actual: "", date: "", status: "Not Started" },
      },
    },
  });

  await prisma.goal.upsert({
    where: { id: "goal_test_2" },
    update: {},
    create: {
      id: "goal_test_2",
      userId: david.id,
      thrustArea: "Product Innovation",
      title: "Redesign the Core Client Onboarding Flow",
      description: "Deliver a friction-free user onboarding wizard layout that shifts typical customer signup times down under 3 minutes.",
      uom: "Numeric (Lower is better)",
      target: "3",
      weightage: 50,
      status: "Pending Approval",
      achievements: {
        "Q1 Check-in": { actual: "4.2", date: "2026-03-30", status: "On Track", calculatedProgress: 71 },
        "Q2 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q3 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q4 Check-in": { actual: "", date: "", status: "Not Started" },
      },
    },
  });

  await prisma.goal.upsert({
    where: { id: "goal_test_3" },
    update: {},
    create: {
      id: "goal_test_3",
      userId: testEmployee.id,
      thrustArea: "Product Innovation",
      title: "Launch Self-Service Workspace Dashboard",
      description: "Deliver a premium self-service dashboard experience allowing clients to manage settings without manual support calls.",
      uom: "% (Higher is better)",
      target: "100",
      weightage: 30,
      status: "Draft",
      achievements: {
        "Q1 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q2 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q3 Check-in": { actual: "", date: "", status: "Not Started" },
        "Q4 Check-in": { actual: "", date: "", status: "Not Started" },
      },
    },
  });

  console.log("✅ Goals seeded");

  // ── Notifications ─────────────────────────────────────────────────────────────
  const notificationsData = [
    {
      id: "notif_1",
      userId: john.id,
      channel: "teams",
      message: "💬 Teams: Sarah Connor submitted her Goal Sheet for Q1 approval. Review and approve to unlock her check-in period.",
      actionType: "deep-link",
      targetMenu: "Team Goals",
      targetTab: sarah_c.id,
      unread: false,
    },
    {
      id: "notif_2",
      userId: john.id,
      channel: "teams",
      message: "💬 Teams: David Miller submitted his Q1 Goal Sheet for approval. Review target adjustments inline.",
      actionType: "deep-link",
      targetMenu: "Team Goals",
      targetTab: david.id,
      unread: true,
    },
    {
      id: "notif_3",
      userId: sarah_c.id,
      channel: "teams",
      message: "💬 Teams: Your Manager John Connor approved and locked your Goal Sheet for Q1 Check-in. Start logging your achievements.",
      actionType: "deep-link",
      targetMenu: "Goals",
      targetTab: "current",
      unread: true,
    },
  ];

  for (const notif of notificationsData) {
    await prisma.notification.upsert({
      where: { id: notif.id },
      update: {},
      create: notif,
    });
  }

  console.log("✅ Notifications seeded");

  // ── Audit Logs ────────────────────────────────────────────────────────────────
  const auditLogsData = [
    {
      user: "Alice Vance (Admin)",
      action: "System Setup",
      details: "Initialized Goal Setting Cycle for FY26. Active cycle set to Q1 Check-in.",
    },
    {
      user: "Sarah Connor (Employee)",
      action: "Scorecard Submitted",
      details: "Submitted goal sheet with 3 goals totalling 100% weightage for Q1 review.",
    },
    {
      user: "John Connor (Manager)",
      action: "Scorecard Approved",
      details: "Approved and locked Sarah Connor's FY26 Q1 Goal Sheet. Review comments saved.",
    },
  ];

  for (const log of auditLogsData) {
    await prisma.auditLog.create({
      data: log,
    });
  }

  console.log("✅ Notifications and audit logs seeded");
  console.log("\n🎉 Direct MongoDB database seeded successfully!");
  console.log("\n📋 Default login credentials (all use password: Intentio@2026)");
  console.log("   alice.vance@intentio.com    → HR Admin");
  console.log("   john.connor@intentio.com    → Manager");
  console.log("   sarah.jenkins@intentio.com  → Manager");
  console.log("   sarah.connor@intentio.com   → Employee");
  console.log("   david.miller@intentio.com   → Employee");
  console.log("   elena.rostova@intentio.com  → Employee");
  console.log("\n📋 Simple requested login credentials (all use password: Intentio@2026)");
  console.log("   admin@test.com              → Admin");
  console.log("   manager@test.com            → Manager");
  console.log("   employee@test.com           → Employee");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error("❌ Seed failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
