import { create } from 'zustand';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

interface AppState {
  // Session & Authentication state
  currentUser: any | null;
  users: any[];
  departments: any[];
  goals: any[];
  auditLogs: any[];
  notifications: any[];
  settings: any;
  comments: Record<string, Record<string, string>>;
  activeRoleView: 'Employee' | 'Manager' | 'Admin';
  
  // UI States
  toasts: ToastMessage[];
  searchQuery: string;
  isSidebarCollapsed: boolean;
  selectedTeamMemberId: string | null;

  // Actions
  setCurrentUser: (user: any) => void;
  setAllCachedData: (data: {
    users: any[];
    departments: any[];
    goals: any[];
    auditLogs: any[];
    notifications: any[];
    settings: any;
    comments: Record<string, Record<string, string>>;
  }) => void;
  
  addToast: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
  
  setSearchQuery: (query: string) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSelectedTeamMemberId: (id: string | null) => void;
  setActiveRoleView: (role: 'Employee' | 'Manager' | 'Admin') => void;

  // Real-time Database Mutators (Optimistic Updates)
  optimisticSaveGoal: (goal: any) => void;
  optimisticDeleteGoal: (goalId: string) => void;
  optimisticUpdateGoalStatus: (userId: string, status: string, managerComment?: string) => void;
  optimisticMarkNotificationRead: (notifId: string) => void;
  optimisticLogAudit: (action: string, details: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  currentUser: null,
  users: [],
  departments: [],
  goals: [],
  auditLogs: [],
  notifications: [],
  settings: { activeCycle: 'Q1 Check-in', escalationGraceDays: { submission: 10, approval: 7, checkin: 15 } },
  comments: {},
  activeRoleView: 'Employee',
  
  toasts: [],
  searchQuery: '',
  isSidebarCollapsed: false,
  selectedTeamMemberId: null,

  setCurrentUser: (user) => set({ 
    currentUser: user,
    activeRoleView: user ? (user.role as any) : 'Employee'
  }),

  setAllCachedData: (data) => set({
    users: data.users,
    departments: data.departments,
    goals: data.goals,
    auditLogs: data.auditLogs,
    notifications: data.notifications,
    settings: data.settings,
    comments: data.comments
  }),

  addToast: (message, type = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    set((state) => ({
      toasts: [...state.toasts, { id, type, message }]
    }));
    // Auto-remove toast after 4.5 seconds
    setTimeout(() => {
      get().removeToast(id);
    }, 4500);
  },

  removeToast: (id) => set((state) => ({
    toasts: state.toasts.filter((t) => t.id !== id)
  })),

  setSearchQuery: (query) => set({ searchQuery: query }),
  setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
  setSelectedTeamMemberId: (id) => set({ selectedTeamMemberId: id }),
  setActiveRoleView: (role) => set({ activeRoleView: role }),

  // Optimistic UI updates
  optimisticSaveGoal: (goal) => {
    set((state) => {
      const exists = state.goals.some((g) => g.id === goal.id);
      let updatedGoals;
      if (exists) {
        updatedGoals = state.goals.map((g) => (g.id === goal.id ? { ...g, ...goal } : g));
      } else {
        updatedGoals = [...state.goals, goal];
      }
      return { goals: updatedGoals };
    });
  },

  optimisticDeleteGoal: (goalId) => {
    set((state) => ({
      goals: state.goals.filter((g) => g.id !== goalId)
    }));
  },

  optimisticUpdateGoalStatus: (userId, status, managerComment) => {
    set((state) => {
      const updatedGoals = state.goals.map((g) => {
        if (g.userId === userId) {
          return { ...g, status };
        }
        return g;
      });
      
      const activeCycle = state.settings.activeCycle;
      const updatedComments = { ...state.comments };
      if (managerComment && activeCycle) {
        if (!updatedComments[userId]) {
          updatedComments[userId] = {};
        }
        updatedComments[userId][activeCycle] = managerComment;
      }

      return {
        goals: updatedGoals,
        comments: updatedComments
      };
    });
  },

  optimisticMarkNotificationRead: (notifId) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === notifId ? { ...n, unread: false } : n))
    }));
  },

  optimisticLogAudit: (action, details) => {
    const userDisplay = get().currentUser ? `${get().currentUser.name} (${get().currentUser.role})` : 'Anonymous';
    const newLog = {
      id: `audit_temp_${Date.now()}`,
      timestamp: new Date().toISOString(),
      user: userDisplay,
      action,
      details
    };
    set((state) => ({
      auditLogs: [newLog, ...state.auditLogs]
    }));
  }
}));
