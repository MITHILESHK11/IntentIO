import { prisma } from './prisma';
import fs from 'fs';
import path from 'path';

// --- IN-MEMORY/JSON PERSISTENCE SERVICE ---
const JSON_DB_PATH = path.join(process.cwd(), 'backend', 'db', 'db.json');

// Safely read from the JSON file
export function readLocalDb(): any {
  try {
    if (!fs.existsSync(JSON_DB_PATH)) {
      // Create path if doesn't exist
      const dir = path.dirname(JSON_DB_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(JSON_DB_PATH, JSON.stringify({
        departments: [],
        users: [],
        goals: [],
        comments: {},
        audit_logs: [],
        notifications: [],
        settings: { activeCycle: 'Q1 Check-in', escalationGraceDays: { submission: 10, approval: 7, checkin: 15 } }
      }, null, 2));
    }
    const raw = fs.readFileSync(JSON_DB_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (error) {
    console.error('Failed to read local JSON database:', error);
    return {};
  }
}

// Safely write to the JSON file
export function writeLocalDb(data: any): boolean {
  try {
    const dir = path.dirname(JSON_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(JSON_DB_PATH, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('Failed to write local JSON database:', error);
    return false;
  }
}

// --- DUAL MODE PERSISTENCE LAYER ---
let prismaClient: any = null;

if (process.env.DATABASE_URL) {
  try {
    prismaClient = prisma;
  } catch (error) {
    console.error('Prisma initialization failed:', error);
  }
}

export const db = {
  // Check if we are running in real PostgreSQL mode
  isPostgresMode(): boolean {
    return prismaClient !== null;
  },

  // Get active Prisma client
  getPrisma(): any {
    if (!prismaClient) {
      throw new Error('Prisma client not initialized. Database URL is missing.');
    }
    return prismaClient;
  },


  // --- GENERIC RETRIEVAL APIS ---
  async getUsers(): Promise<any[]> {
    if (prismaClient) {
      try {
        return await prismaClient.user.findMany();
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }
    return readLocalDb().users || [];
  },

  async getDepartments(): Promise<any[]> {
    if (prismaClient) {
      try {
        return await prismaClient.department.findMany();
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }
    return readLocalDb().departments || [];
  },

  async getGoals(): Promise<any[]> {
    if (prismaClient) {
      try {
        return await prismaClient.goal.findMany();
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }
    return readLocalDb().goals || [];
  },

  async getAuditLogs(): Promise<any[]> {
    if (prismaClient) {
      try {
        return await prismaClient.auditLog.findMany({
          orderBy: { timestamp: 'desc' }
        });
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }
    return readLocalDb().audit_logs || [];
  },

  async getNotifications(): Promise<any[]> {
    if (prismaClient) {
      try {
        return await prismaClient.notification.findMany({
          orderBy: { timestamp: 'desc' }
        });
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }
    return readLocalDb().notifications || [];
  },

  async getSettings(): Promise<any> {
    if (prismaClient) {
      try {
        const setts = await prismaClient.settings.findFirst();
        if (setts) return setts;
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }
    return readLocalDb().settings || { activeCycle: 'Q1 Check-in' };
  },

  // --- CORE GOAL SHEET TRANSACTIONS ---
  async saveGoal(goal: any, userId: string): Promise<any> {
    if (prismaClient) {
      try {
        if (goal.id && !goal.id.startsWith('g_temp')) {
          return await prismaClient.goal.update({
            where: { id: goal.id },
            data: {
              thrustArea: goal.thrustArea,
              title: goal.title,
              description: goal.description,
              uom: goal.uom,
              target: goal.target,
              weightage: goal.weightage,
              isShared: goal.isShared || false,
              primaryOwnerId: goal.primaryOwnerId || userId,
              status: goal.status || 'Draft',
              achievements: goal.achievements
            }
          });
        } else {
          return await prismaClient.goal.create({
            data: {
              userId,
              thrustArea: goal.thrustArea,
              title: goal.title,
              description: goal.description,
              uom: goal.uom,
              target: goal.target,
              weightage: goal.weightage,
              isShared: goal.isShared || false,
              primaryOwnerId: goal.primaryOwnerId || userId,
              status: 'Draft',
              achievements: goal.achievements || {
                'Q1 Check-in': { actual: '', date: '', status: 'Not Started' },
                'Q2 Check-in': { actual: '', date: '', status: 'Not Started' },
                'Q3 Check-in': { actual: '', date: '', status: 'Not Started' },
                'Q4 Check-in': { actual: '', date: '', status: 'Not Started' }
              }
            }
          });
        }
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    // Local JSON operation fallback
    const dbData = readLocalDb();
    if (goal.id && !goal.id.startsWith('g_temp')) {
      dbData.goals = dbData.goals.map((g: any) => {
        if (g.id === goal.id) {
          return { ...g, ...goal };
        }
        return g;
      });
    } else {
      const newGoal = {
        ...goal,
        id: `g_local_${Date.now()}`,
        userId,
        status: 'Draft',
        achievements: goal.achievements || {
          'Q1 Check-in': { actual: '', date: '', status: 'Not Started' },
          'Q2 Check-in': { actual: '', date: '', status: 'Not Started' },
          'Q3 Check-in': { actual: '', date: '', status: 'Not Started' },
          'Q4 Check-in': { actual: '', date: '', status: 'Not Started' }
        }
      };
      dbData.goals.push(newGoal);
      goal = newGoal;
    }
    writeLocalDb(dbData);
    return goal;
  },

  async deleteGoal(goalId: string): Promise<boolean> {
    if (prismaClient) {
      try {
        await prismaClient.goal.delete({ where: { id: goalId } });
        return true;
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    const dbData = readLocalDb();
    const originalLen = dbData.goals.length;
    dbData.goals = dbData.goals.filter((g: any) => g.id !== goalId);
    writeLocalDb(dbData);
    return dbData.goals.length < originalLen;
  },

  async updateGoalSheetStatus(userId: string, status: string, activeCycle?: string, managerComment?: string): Promise<boolean> {
    if (prismaClient) {
      try {
        await prismaClient.goal.updateMany({
          where: { userId },
          data: { status }
        });
        if (managerComment && activeCycle) {
          // Relational updates or raw comment save
        }
        return true;
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    const dbData = readLocalDb();
    dbData.goals = dbData.goals.map((g: any) => {
      if (g.userId === userId) {
        return { ...g, status };
      }
      return g;
    });
    if (managerComment && activeCycle) {
      if (!dbData.comments[userId]) {
        dbData.comments[userId] = {};
      }
      dbData.comments[userId][activeCycle] = managerComment;
    }
    return writeLocalDb(dbData);
  },

  async logAudit(user: string, action: string, details: string): Promise<any> {
    const newLog = {
      id: `audit_${Date.now()}`,
      timestamp: new Date().toISOString(),
      user,
      action,
      details
    };

    if (prismaClient) {
      try {
        return await prismaClient.auditLog.create({ data: newLog });
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    const dbData = readLocalDb();
    dbData.audit_logs.unshift(newLog);
    writeLocalDb(dbData);
    return newLog;
  },

  async createNotification(notif: any): Promise<any> {
    const newNotif = {
      id: `n_local_${Date.now()}`,
      timestamp: new Date().toISOString(),
      unread: true,
      ...notif
    };

    if (prismaClient) {
      try {
        return await prismaClient.notification.create({ data: newNotif });
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    const dbData = readLocalDb();
    dbData.notifications.unshift(newNotif);
    writeLocalDb(dbData);
    return newNotif;
  },

  async updateNotificationRead(notifId: string): Promise<boolean> {
    if (prismaClient) {
      try {
        await prismaClient.notification.update({
          where: { id: notifId },
          data: { unread: false }
        });
        return true;
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    const dbData = readLocalDb();
    dbData.notifications = dbData.notifications.map((n: any) => {
      if (n.id === notifId) {
        return { ...n, unread: false };
      }
      return n;
    });
    return writeLocalDb(dbData);
  },

  async updateSettings(settings: any): Promise<boolean> {
    if (prismaClient) {
      try {
        const exist = await prismaClient.settings.findFirst();
        if (exist) {
          await prismaClient.settings.update({
            where: { id: exist.id },
            data: settings
          });
        } else {
          await prismaClient.settings.create({ data: settings });
        }
        return true;
      } catch (e) {
        console.warn('PostgreSQL failed, falling back to local JSON DB:', e);
      }
    }

    const dbData = readLocalDb();
    dbData.settings = { ...dbData.settings, ...settings };
    return writeLocalDb(dbData);
  }
};
