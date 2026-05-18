import { NextRequest, NextResponse } from "next/server";
import { getCollection, toObjectId } from "@/lib/mongodb";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, password, role, title, departmentId, managerId, managerName } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    // Check for existing user
    const usersCollection = await getCollection("User");
    const existing = await usersCollection.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const adAvatar = name
      .split(" ")
      .slice(0, 2)
      .map((n: string) => n[0])
      .join("")
      .toUpperCase();

    // Map departmentId and managerId to ObjectId if they exist
    const docUser: any = {
      name,
      email,
      passwordHash,
      role: role || "Employee",
      title: title || "Corporate Associate",
      departmentId: departmentId ? toObjectId(departmentId) : null,
      managerId: managerId ? toObjectId(managerId) : null,
      managerName: managerName || null,
      adAvatar,
      timezone: "GMT+5:30",
      notificationPreferences: JSON.stringify({ email: true, teams: true }),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await usersCollection.insertOne(docUser);
    const insertedUser = {
      id: result.insertedId.toString(),
      name,
      email,
      role: docUser.role,
      title: docUser.title,
      adAvatar,
      createdAt: docUser.createdAt,
    };

    // Create welcome notification
    const notificationsCollection = await getCollection("Notification");
    await notificationsCollection.insertOne({
      userId: result.insertedId,
      channel: "email",
      message: `Welcome to Intentio, ${name}! Your account has been created. Start by setting up your goals for the current cycle.`,
      unread: true,
      timestamp: new Date(),
    });

    return NextResponse.json({ success: true, user: insertedUser }, { status: 201 });
  } catch (error: any) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error. Please try again." },
      { status: 500 }
    );
  }
}
