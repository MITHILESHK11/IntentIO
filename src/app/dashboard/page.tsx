"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { useAppStore } from '@/lib/store';
import { 
  getDatabaseStateAction, saveGoalAction, deleteGoalAction,
  submitGoalSheetAction, approveGoalSheetAction, rejectGoalSheetAction,
  logCheckInAction, overrideTargetAction, runComplianceSweepAction,
  markNotificationReadAction 
} from '@/app/actions';
import { 
  Target, BarChart3, Users, Clock, ShieldAlert, Sparkles, Building,
  Search, Moon, Sun, Bell, LogOut, Settings, Award, AlertCircle,
  Plus, Check, X, Edit2, Trash2, ArrowRight, Download, ChevronRight,
  TrendingUp, Calendar, ArrowUpRight, HelpCircle, Lock, Unlock, MessageSquare,
  Layers, Terminal, CheckSquare
} from 'lucide-react';
import confetti from 'canvas-confetti';

// Lazy load Recharts to prevent SSR hydration mismatches
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, status: sessionStatus } = useSession();
  const { 
    users, departments, goals, 
    auditLogs, notifications, settings, comments,
    toasts, searchQuery, isSidebarCollapsed, selectedTeamMemberId,
    setAllCachedData, addToast, setSearchQuery, setSidebarCollapsed, 
    setSelectedTeamMemberId, optimisticSaveGoal, 
    optimisticDeleteGoal, optimisticUpdateGoalStatus, optimisticMarkNotificationRead,
    optimisticLogAudit
  } = useAppStore();

  // Derive currentUser from NextAuth session
  const currentUser = session?.user as any ?? null;
  const activeRoleView = currentUser?.role ?? 'Employee';

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'goals' | 'checkins' | 'analytics' | 'admin' | 'settings'>('overview');
  
  // Stepper state for goal creation
  const [isStepperOpen, setIsStepperOpen] = useState(false);
  const [stepperStep, setStepperStep] = useState<1 | 2>(1);
  const [editingGoal, setEditingGoal] = useState<any | null>(null);
  
  // Goal form values
  const [goalThrustArea, setGoalThrustArea] = useState<'Customer Growth' | 'Operational Excellence' | 'Product Innovation' | 'Capability Building'>('Customer Growth');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDescription, setGoalDescription] = useState('');
  const [goalUom, setGoalUom] = useState<string>('% (Higher is better)');
  const [goalTarget, setGoalTarget] = useState<any>('');
  const [goalWeightage, setGoalWeightage] = useState<number>(20);

  // Check-in state
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [selectedCheckInGoal, setSelectedCheckInGoal] = useState<any | null>(null);
  const [checkInCycle, setCheckInCycle] = useState<string>('Q1 Check-in');
  const [checkInActual, setCheckInActual] = useState<any>('');
  const [checkInDate, setCheckInDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Manager slide-over details panel
  const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
  const [managerComment, setManagerComment] = useState('');
  const [overrideGoalId, setOverrideGoalId] = useState<string | null>(null);
  const [overrideTargetVal, setOverrideTargetVal] = useState<any>('');
  const [overrideWeightVal, setOverrideWeightVal] = useState<number>(10);
  
  // Search state
  const [searchFocused, setSearchFocused] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  // AI Copilot Panel state variables
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [aiPromptInput, setAiPromptInput] = useState('');
  const [aiChatHistory, setAiChatHistory] = useState<Array<{ role: 'user' | 'assistant', content: string }>>([
    { role: 'assistant', content: `Hello! I am your Intentio workflow copilot. I am connected directly to the database via secure transactional tools.

How can I help you today? Try one of the quick actions below!` }
  ]);
  const [aiConsoleLogs, setAiConsoleLogs] = useState<string[]>([]);
  const [aiIsStreaming, setAiIsStreaming] = useState(false);
  const [aiIsThinking, setAiIsThinking] = useState(false);
  const [aiActiveTool, setAiActiveTool] = useState<string | null>(null);

  // Persistent Theme State & Logic
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const root = document.documentElement;
    if (savedTheme === 'dark') {
      root.classList.add('dark');
      setIsDarkMode(true);
    } else if (savedTheme === 'light') {
      root.classList.remove('dark');
      setIsDarkMode(false);
    } else {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (systemDark) {
        root.classList.add('dark');
        setIsDarkMode(true);
      }
    }
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.remove('dark');
      setIsDarkMode(false);
      localStorage.setItem('theme', 'light');
    } else {
      root.classList.add('dark');
      setIsDarkMode(true);
      localStorage.setItem('theme', 'dark');
    }
  };

  const [isClient, setIsClient] = useState(false);

  // Redirect unauthenticated users
  useEffect(() => {
    if (sessionStatus === 'unauthenticated') {
      router.push('/login');
    }
  }, [sessionStatus, router]);

  // Load system data on startup
  useEffect(() => {
    setIsClient(true);
    async function loadData() {
      const res = await getDatabaseStateAction();
      if (res.success && res.data) {
        setAllCachedData(res.data);
      }
      setIsLoading(false);
    }
    if (sessionStatus === 'authenticated') {
      loadData();
    }
  }, [sessionStatus, setAllCachedData]);

  // --- DYNAMIC DATA FILTER & COMPUTATIONS (Memoized for Peak Performance & Placed Above Early Returns) ---
  const myGoals = React.useMemo(() => {
    if (!currentUser) return [];
    return goals.filter((g: any) => g.userId === currentUser.id);
  }, [goals, currentUser]);
  
  // Filtered goals by search query
  const filteredGoals = React.useMemo(() => {
    return myGoals.filter((g: any) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return g.title.toLowerCase().includes(q) || g.thrustArea.toLowerCase().includes(q) || g.description.toLowerCase().includes(q);
    });
  }, [myGoals, searchQuery]);

  const mySumWeight = React.useMemo(() => {
    return myGoals.reduce((sum: number, g: any) => sum + g.weightage, 0);
  }, [myGoals]);

  // Dynamic Q1 Progress math for current user
  const myQ1WeightedAchievement = React.useMemo(() => {
    let progress = 0;
    myGoals.forEach((g: any) => {
      const q1 = g.achievements?.['Q1 Check-in'];
      if (q1 && q1.calculatedProgress !== undefined) {
        progress += Math.round((q1.calculatedProgress * g.weightage) / 100);
      }
    });
    return progress;
  }, [myGoals]);

  // Direct reports lists
  const directReports = React.useMemo(() => {
    if (!currentUser) return [];
    return users.filter((u: any) => u.managerId === currentUser.id);
  }, [users, currentUser]);

  const selectedReportUser = React.useMemo(() => {
    if (!selectedTeamMemberId) return null;
    return users.find((u: any) => u.id === selectedTeamMemberId);
  }, [users, selectedTeamMemberId]);

  const selectedReportGoals = React.useMemo(() => {
    if (!selectedTeamMemberId) return [];
    return goals.filter((g: any) => g.userId === selectedTeamMemberId);
  }, [goals, selectedTeamMemberId]);

  // Deep search query filters for direct reports, report scorecards, and audit logs
  const filteredDirectReports = React.useMemo(() => {
    return directReports.filter((u: any) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      const deptName = departments.find(d => d.id === u.departmentId)?.name || '';
      return u.name.toLowerCase().includes(q) || u.title.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || deptName.toLowerCase().includes(q);
    });
  }, [directReports, searchQuery, departments]);

  const filteredSelectedReportGoals = React.useMemo(() => {
    return selectedReportGoals.filter((g: any) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return g.title.toLowerCase().includes(q) || g.thrustArea.toLowerCase().includes(q) || g.description.toLowerCase().includes(q);
    });
  }, [selectedReportGoals, searchQuery]);

  const filteredAuditLogs = React.useMemo(() => {
    return auditLogs.filter((log: any) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return log.user.toLowerCase().includes(q) || log.action.toLowerCase().includes(q) || log.details.toLowerCase().includes(q);
    });
  }, [auditLogs, searchQuery]);

  const triggerAiCopilot = async (overridePrompt?: string) => {
    const inputPrompt = overridePrompt || aiPromptInput;
    if (!inputPrompt.trim() || aiIsStreaming) return;

    setIsAiPanelOpen(true);

    const userMsg = { role: 'user' as const, content: inputPrompt };
    setAiChatHistory(prev => [...prev, userMsg]);
    setAiPromptInput('');
    setAiIsThinking(true);
    setAiConsoleLogs(["🧠 Initiating agent reasoning matrix..."]);

    try {
      const response = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: inputPrompt })
      });

      if (!response.ok) {
        throw new Error('Failed to run AI request.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No readable stream.');

      const decoder = new TextDecoder();
      let done = false;
      let streamedResponse = '';

      setAiIsThinking(false);
      setAiIsStreaming(true);

      setAiChatHistory(prev => [...prev, { role: 'assistant', content: '' }]);

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event = JSON.parse(line.substring(6));
                
                if (event.type === 'thinking') {
                  setAiConsoleLogs(prev => [...prev, event.message]);
                } else if (event.type === 'tool_start') {
                  setAiActiveTool(event.tool);
                  setAiConsoleLogs(prev => [...prev, `🛠️ Starting tool execution: ${event.tool}...`]);
                } else if (event.type === 'tool_complete') {
                  setAiActiveTool(null);
                  setAiConsoleLogs(prev => [...prev, `✅ Tool completed successfully.`]);
                } else if (event.type === 'message') {
                  streamedResponse += event.content;
                  setAiChatHistory(prev => {
                    const next = [...prev];
                    next[next.length - 1] = { role: 'assistant', content: streamedResponse };
                    return next;
                  });
                } else if (event.type === 'error') {
                  setAiConsoleLogs(prev => [...prev, `❌ Error: ${event.message}`]);
                }
              } catch (err) {
                // Ignore parser anomalies
              }
            }
          }
        }
      }

      // Automatically reload database state
      const reloadRes = await getDatabaseStateAction();
      if (reloadRes.success && reloadRes.data) {
        setAllCachedData(reloadRes.data);
      }

    } catch (e: any) {
      setAiIsThinking(false);
      setAiIsStreaming(false);
      setAiChatHistory(prev => [...prev, { role: 'assistant', content: `⚠️ **API Connection Error:** ${e.message}. Please check that the server is online and try again.` }]);
    } finally {
      setAiIsStreaming(false);
      setAiActiveTool(null);
    }
  };

  if (sessionStatus === 'loading' || isLoading || !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Loading aligned workspace...</p>
        </div>
      </div>
    );
  }

  // Handle real logout via NextAuth
  const handleLogout = async () => {
    await signOut({ callbackUrl: '/login' });
  };

  // --- GOAL STEPPER CRUD ACTIONS ---
  const openNewGoalStepper = () => {
    setEditingGoal(null);
    setGoalThrustArea('Customer Growth');
    setGoalTitle('');
    setGoalDescription('');
    setGoalUom('% (Higher is better)');
    setGoalTarget('');
    setGoalWeightage(20);
    setStepperStep(1);
    setIsStepperOpen(true);
  };

  const openEditGoalStepper = (goal: any) => {
    if (goal.status === 'Approved' || goal.status === 'Pending Approval') {
      addToast('Goal Sheet is locked for approval. Revisions require manager unlocking.', 'warning');
      return;
    }
    setEditingGoal(goal);
    setGoalThrustArea(goal.thrustArea);
    setGoalTitle(goal.title);
    setGoalDescription(goal.description);
    setGoalUom(goal.uom);
    setGoalTarget(goal.target);
    setGoalWeightage(goal.weightage);
    setStepperStep(1);
    setIsStepperOpen(true);
  };

  const handleSaveGoal = async () => {
    if (goalTitle.trim().length < 5) {
      addToast('Title must be at least 5 characters long.', 'warning');
      return;
    }
    if (goalDescription.trim().length < 10) {
      addToast('Description must be at least 10 characters long.', 'warning');
      return;
    }

    const payload = {
      id: editingGoal?.id || `g_temp_${Date.now()}`,
      thrustArea: goalThrustArea,
      title: goalTitle,
      description: goalDescription,
      uom: goalUom,
      target: goalTarget,
      weightage: Number(goalWeightage),
      status: 'Draft',
      achievements: editingGoal?.achievements || {
        'Q1 Check-in': { actual: '', date: '', status: 'Not Started' },
        'Q2 Check-in': { actual: '', date: '', status: 'Not Started' },
        'Q3 Check-in': { actual: '', date: '', status: 'Not Started' },
        'Q4 Check-in': { actual: '', date: '', status: 'Not Started' }
      }
    };

    // Trigger optimistic store mutation
    optimisticSaveGoal(payload);
    setIsStepperOpen(false);
    
    // Sync backend
    const res = await saveGoalAction(payload, currentUser.id, currentUser.name);
    if (res.success) {
      addToast(editingGoal ? 'Goal adjusted successfully' : 'Goal drafted successfully', 'success');
      // Refresh DB State
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Failed to save goal', 'error');
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    optimisticDeleteGoal(goalId);
    const res = await deleteGoalAction(goalId, currentUser.name);
    if (res.success) {
      addToast('Draft goal deleted successfully', 'success');
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Failed to delete goal', 'error');
    }
  };

  const handleSubmitScorecard = async () => {
    // Optimistic status update
    optimisticUpdateGoalStatus(currentUser.id, 'Pending Approval');
    
    const res = await submitGoalSheetAction(currentUser.id, currentUser.name);
    if (res.success) {
      addToast(`Goal Sheet submitted successfully to your manager ${currentUser.managerName || 'your manager'}.`, 'success');
      confetti({ particleCount: 50, spread: 40 });
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Failed to submit scorecard', 'error');
    }
  };

  // --- CHECK-IN SCORECARD SUBMISSIONS ---
  const openCheckInModal = (goal: any) => {
    setSelectedCheckInGoal(goal);
    setCheckInActual('');
    setCheckInDate(new Date().toISOString().split('T')[0]);
    setIsCheckInOpen(true);
  };

  const handleCheckInSubmit = async () => {
    if (!checkInActual) {
      addToast('Please input an achievement reading.', 'warning');
      return;
    }

    setIsCheckInOpen(false);
    const res = await logCheckInAction(
      selectedCheckInGoal.id,
      checkInCycle,
      checkInActual,
      checkInDate,
      currentUser.name
    );

    if (res.success) {
      addToast(`Quarterly Check-in saved. Progress computed: ${res.progress}%`, 'success');
      confetti({ particleCount: 60, spread: 35, origin: { y: 0.8 } });
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Failed to log check-in', 'error');
    }
  };

  // --- MANAGER ACTIONS ---
  const handleManagerApprove = async (memberId: string) => {
    optimisticUpdateGoalStatus(memberId, 'Approved', managerComment);
    setIsSlideOverOpen(false);
    const res = await approveGoalSheetAction(memberId, settings.activeCycle, managerComment, currentUser.name);
    if (res.success) {
      addToast('Direct report Scorecard approved and locked successfully.', 'success');
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Approval failed', 'error');
    }
  };

  const handleManagerReject = async (memberId: string) => {
    optimisticUpdateGoalStatus(memberId, 'Draft', managerComment);
    setIsSlideOverOpen(false);
    const res = await rejectGoalSheetAction(memberId, settings.activeCycle, managerComment, currentUser.name);
    if (res.success) {
      addToast('Goal Sheet returned to draft for revisions.', 'info');
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Operation failed', 'error');
    }
  };

  const handleOverrideSubmit = async () => {
    if (!overrideGoalId) return;
    const res = await overrideTargetAction(overrideGoalId, overrideTargetVal, Number(overrideWeightVal), currentUser.name);
    if (res.success) {
      addToast('Inline target adjustment completed successfully.', 'success');
      setOverrideGoalId(null);
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Override failed', 'error');
    }
  };

  // --- ADMIN ACTIONS ---
  const handleComplianceSweep = async () => {
    const res = await runComplianceSweepAction(currentUser.name);
    if (res.success) {
      addToast(`Grace period sweep complete. Raise level 3 warning escalations.`, 'success');
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Compliance sweep failed', 'error');
    }
  };

  const handleAdminUnlock = async (memberId: string) => {
    const res = await rejectGoalSheetAction(memberId, settings.activeCycle, 'Administrative Unlock override trigger', currentUser.name);
    if (res.success) {
      addToast('Administrative override: Goal sheet unlocked for corrections.', 'success');
      const syncRes = await getDatabaseStateAction();
      if (syncRes.success && syncRes.data) setAllCachedData(syncRes.data);
    } else {
      addToast(res.error || 'Unlock failed', 'error');
    }
  };

  const handleNotificationRead = async (id: string) => {
    optimisticMarkNotificationRead(id);
    await markNotificationReadAction(id);
  };

  // CSV planned vs actual exporter
  const exportPlannedVsActualCsv = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Employee,Thrust Area,Goal Title,Target,UoM,Weightage,Status,Q1 Achievement,Progress Score\n";
    
    goals.forEach((g: any) => {
      const emp = users.find((u: any) => u.id === g.userId)?.name || 'Unknown';
      const q1Act = g.achievements?.['Q1 Check-in']?.actual || 'N/A';
      const q1Prog = g.achievements?.['Q1 Check-in']?.calculatedProgress !== undefined ? `${g.achievements?.['Q1 Check-in']?.calculatedProgress}%` : '0%';
      
      csvContent += `"${emp}","${g.thrustArea}","${g.title}","${g.target}","${g.uom}",${g.weightage}%,${g.status},"${q1Act}","${q1Prog}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Intentio_Scorecards_Report_FY26.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('Excel CSV planned vs actual scorecard generated!', 'success');
  };

  const activeSheetStatus = myGoals[0]?.status || 'Draft';
  const activeReportComment = selectedTeamMemberId ? (comments[selectedTeamMemberId]?.[settings.activeCycle] || '') : '';

  // Departmental distribution metrics (Line chart data)
  const chartData = [
    { name: 'Sarah Connor', Target: 100, Progress: 114 },
    { name: 'David Miller', Target: 100, Progress: 0 },
    { name: 'Elena Rostova', Target: 100, Progress: 0 }
  ];

  return (
    <div className="app-layout">
      {/* Dynamic Left Sidebar */}
      <aside className={`sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header flex-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-lg">IN</div>
            {!isSidebarCollapsed && <span className="font-semibold tracking-tight text-md font-heading">INTENTIO</span>}
          </div>
        </div>

        <div className="sidebar-menu">
          <div 
            onClick={() => setActiveTab('overview')} 
            className={`sidebar-item ${activeTab === 'overview' ? 'active' : ''}`}
          >
            <Layers className="w-4 h-4" />
            {!isSidebarCollapsed && <span>Dashboard</span>}
          </div>
          
          <div 
            onClick={() => setActiveTab('goals')} 
            className={`sidebar-item ${activeTab === 'goals' ? 'active' : ''}`}
          >
            <Target className="w-4 h-4" />
            {!isSidebarCollapsed && <span>Goal Sheet</span>}
          </div>

          <div 
            onClick={() => setActiveTab('checkins')} 
            className={`sidebar-item ${activeTab === 'checkins' ? 'active' : ''}`}
          >
            <Clock className="w-4 h-4" />
            {!isSidebarCollapsed && <span>Check-ins</span>}
          </div>

          <div 
            onClick={() => setActiveTab('analytics')} 
            className={`sidebar-item ${activeTab === 'analytics' ? 'active' : ''}`}
          >
            <BarChart3 className="w-4 h-4" />
            {!isSidebarCollapsed && <span>Analytics</span>}
          </div>

          {activeRoleView === 'Admin' && (
            <div 
              onClick={() => setActiveTab('admin')} 
              className={`sidebar-item ${activeTab === 'admin' ? 'active' : ''}`}
            >
              <Building className="w-4 h-4" />
              {!isSidebarCollapsed && <span>Governance</span>}
            </div>
          )}

          <div 
            onClick={() => setActiveTab('settings')} 
            className={`sidebar-item ${activeTab === 'settings' ? 'active' : ''}`}
          >
            <Settings className="w-4 h-4" />
            {!isSidebarCollapsed && <span>Settings</span>}
          </div>
        </div>


      </aside>

      {/* Main Content Area */}
      <main className="main-container">
        
        {/* Top Navbar Header */}
        <header className="navbar">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSidebarCollapsed(!isSidebarCollapsed)}
              className="text-zinc-500 hover:text-zinc-800 dark:hover:text-white cursor-pointer"
            >
              <Plus className={`w-4 h-4 transition-transform ${isSidebarCollapsed ? '' : 'rotate-45'}`} />
            </button>
            
            {/* Search Bar */}
            <div className={`relative flex items-center border border-[#e4e4e7] dark:border-[#27272a] rounded-lg px-2 bg-zinc-50 dark:bg-zinc-900 transition-all ${searchFocused ? 'w-80 border-indigo-500' : 'w-60'}`}>
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5" />
              <input
                type="text"
                placeholder="Search goals, thrust areas, or audit..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                className="bg-transparent border-none outline-none text-xs w-full pl-6 py-1"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300 px-2 py-0.5 rounded">
              Active Cycle: {settings.activeCycle}
            </span>

            {/* AI Copilot Toggle Button */}
            <button
              onClick={() => setIsAiPanelOpen(!isAiPanelOpen)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] ${
                isAiPanelOpen
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                  : 'bg-white dark:bg-zinc-950 border-[#e4e4e7] dark:border-[#27272a] text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${isAiPanelOpen ? 'animate-pulse text-white' : 'text-indigo-500'}`} />
              <span>AI Copilot</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="w-7 h-7 rounded-lg border border-[#e4e4e7] dark:border-[#27272a] flex items-center justify-center bg-white dark:bg-zinc-950 hover:bg-gray-50 dark:hover:bg-zinc-900 cursor-pointer text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors animate-[fadeIn_0.2s_ease-out]"
              title="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>

            {/* Notification Drawer Trigger */}
            <div className="relative">
              <button 
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className="text-zinc-500 hover:text-zinc-800 dark:hover:text-white cursor-pointer relative"
              >
                <Bell className="w-4.5 h-4.5" />
                {notifications.some(n => n.unread && n.userId === currentUser.id) && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full animate-bounce"></span>
                )}
              </button>

              {isNotificationOpen && (
                <div className="absolute right-0 mt-3 w-80 bg-white dark:bg-zinc-950 border border-[#e4e4e7] dark:border-[#27272a] rounded-xl shadow-lg z-50 p-3 max-h-[360px] overflow-y-auto">
                  <div className="flex-between pb-2 border-b border-[#e4e4e7] dark:border-[#27272a] mb-2">
                    <span className="text-xs font-semibold font-heading">Notifications</span>
                    <span className="text-[10px] text-zinc-400">Teams & Email Simulator</span>
                  </div>

                  <div className="space-y-2">
                    {notifications.filter(n => n.userId === currentUser.id).length === 0 ? (
                      <p className="text-[10px] text-zinc-400 text-center py-4">No active warnings or alerts.</p>
                    ) : (
                      notifications.filter(n => n.userId === currentUser.id).map((n) => (
                        <div 
                          key={n.id}
                          onClick={() => handleNotificationRead(n.id)}
                          className={`p-2.5 rounded-lg border text-[11px] leading-relaxed cursor-pointer transition ${
                            n.unread 
                              ? 'border-indigo-100 bg-indigo-50/20 dark:border-indigo-900/20 deep-link-glowing' 
                              : 'border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <p className="text-zinc-800 dark:text-zinc-200">{n.message}</p>
                          <div className="flex-between mt-1 text-[9px] text-zinc-400">
                            <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                            {n.unread && <span className="text-indigo-600 font-semibold uppercase tracking-wider">Unread</span>}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Real User Profile Dropdown */}
            <div className="relative">
              <button 
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center gap-2 text-left cursor-pointer focus:outline-none hover:opacity-90 transition-opacity"
              >
                <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs border border-zinc-200 dark:border-zinc-800 shadow-sm shrink-0">
                  {currentUser.adAvatar}
                </div>
                <div className="hidden sm:block min-w-0">
                  <p className="text-xs font-semibold truncate text-zinc-800 dark:text-zinc-100 leading-tight">{currentUser.name}</p>
                  <p className="text-[9px] text-zinc-400 truncate leading-none mt-0.5">{currentUser.title}</p>
                </div>
              </button>

              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-3 w-56 bg-white dark:bg-zinc-950 border border-[#e4e4e7] dark:border-[#27272a] rounded-xl shadow-lg z-50 p-2 animate-[fadeIn_0.15s_ease-out]">
                  <div className="px-3 py-2.5 border-b border-[#e4e4e7] dark:border-[#27272a] mb-1.5">
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">{currentUser.name}</p>
                    <p className="text-[10px] text-zinc-500 truncate mt-0.5">{currentUser.email}</p>
                    <span className="inline-block mt-2 text-[9px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300 px-2 py-0.5 rounded">
                      {currentUser.role} Account
                    </span>
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg cursor-pointer transition-colors text-left font-semibold"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Workspace Area */}
        <div className="content-area">
          
          {/* TOAST MESSAGES POPUP LAYER */}
          <div className="fixed bottom-6 right-6 z-200 flex flex-col gap-2 max-w-sm w-full">
            {toasts.map((toast) => (
              <div 
                key={toast.id}
                className={`p-3 rounded-lg border shadow-lg flex items-center justify-between text-xs font-medium animate-[fadeIn_0.2s_ease-out] ${
                  toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/20 dark:border-emerald-900 dark:text-emerald-300' :
                  toast.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/20 dark:border-amber-900 dark:text-amber-300' :
                  toast.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/20 dark:border-rose-900 dark:text-rose-300' :
                  'bg-indigo-50 border-indigo-200 text-indigo-800 dark:bg-indigo-950/20 dark:border-indigo-900 dark:text-indigo-300'
                }`}
              >
                <span>{toast.message}</span>
                <button onClick={() => useAppStore.getState().removeToast(toast.id)} className="text-zinc-400 hover:text-zinc-600 ml-2">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* DYNAMIC TAB SWITCHER */}
          
          {/* TAB 1: WORKSPACE OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              
              {/* Header Title Grid */}
              <div className="flex-between">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight font-heading text-zinc-900 dark:text-zinc-50">
                    {activeRoleView === 'Employee' ? 'My Performance OKRs' :
                     activeRoleView === 'Manager' ? 'Team Performance Dashboard' :
                     'Operations & Compliance Governance'}
                  </h1>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {activeRoleView === 'Employee' ? 'Enforce strict 100% capacity balance, assign key targets, and check in quarterly.' :
                     activeRoleView === 'Manager' ? 'Review team scorecards, override targets inline, and lock sheets.' :
                     'Monitor direct reporting AD hierarchies, compliance escalations, and immutable trail logs.'}
                  </p>
                </div>
                
                {activeRoleView === 'Employee' && (
                  <button 
                    onClick={openNewGoalStepper}
                    className="btn btn-primary cursor-pointer font-heading"
                    disabled={activeSheetStatus === 'Approved' || activeSheetStatus === 'Pending Approval'}
                  >
                    <Plus className="w-4 h-4" />
                    Draft New Goal
                  </button>
                )}
              </div>

              {/* EMPLOYEE DASHBOARD CONTENT */}
              {activeRoleView === 'Employee' && (
                <>
                  {/* Stepper Status Indicators */}
                  <div className="grid-3">
                    <div className="card p-4 flex flex-row items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 font-semibold">Q1 Weighted Achievement</span>
                        <p className="text-2xl font-bold font-heading text-zinc-900 dark:text-zinc-50">{myQ1WeightedAchievement}% progress</p>
                      </div>
                    </div>

                    <div className="card p-4 flex flex-row items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 font-semibold">Goal Sheet Locked Status</span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`badge ${
                            activeSheetStatus === 'Approved' ? 'badge-completed' :
                            activeSheetStatus === 'Pending Approval' ? 'badge-inprogress' :
                            'badge-inactive'
                          }`}>{activeSheetStatus}</span>
                        </div>
                      </div>
                    </div>

                    <div className="card p-4 flex flex-row items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center shrink-0">
                        <Plus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 font-semibold">Total Goal Weightage</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-xl font-bold font-heading text-zinc-900 dark:text-zinc-50">{mySumWeight}% / 100%</p>
                          {mySumWeight === 100 ? (
                            <span className="text-xs text-emerald-600 font-semibold flex items-center gap-0.5">
                              <Check className="w-3.5 h-3.5" /> Valid
                            </span>
                          ) : (
                            <span className="text-[10px] text-rose-500 font-semibold flex items-center gap-0.5">
                              <AlertCircle className="w-3.5 h-3.5" /> Invalid sum
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Warning prompt if sheet is invalid */}
                  {mySumWeight !== 100 && (
                    <div className="p-4 border border-rose-200 bg-rose-50/20 text-rose-800 dark:border-rose-900/20 dark:text-rose-300 rounded-lg flex items-center gap-3 text-xs leading-relaxed">
                      <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
                      <div>
                        <p className="font-semibold">Goal Sheet validation warning active</p>
                        <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">
                          The cumulative weightage of your goals is currently **{mySumWeight}%**. You must adjust goal weights so they sum to exactly **100%** before submitting to {currentUser.managerName || 'your manager'} for final Q1 approvals.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Manager Feedback Section */}
                  {comments[currentUser.id]?.[settings.activeCycle] && (
                    <div className="p-4 border border-indigo-100 bg-indigo-50/20 dark:border-indigo-900/20 rounded-lg text-xs flex gap-3">
                      <MessageSquare className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">Manager Q1 Appraisal Feedback ({currentUser.managerName || 'your manager'})</span>
                        <p className="text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed italic">
                          "{comments[currentUser.id][settings.activeCycle]}"
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Goals Stepper Cards lists */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold tracking-tight font-heading text-zinc-900 dark:text-zinc-50">My OKR Goals Grid</h3>
                    {filteredGoals.length === 0 ? (
                      <div className="text-center py-12 border border-dashed border-[#e4e4e7] dark:border-[#27272a] rounded-lg">
                        <Target className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">No goals created yet.</p>
                        <p className="text-xs text-zinc-500 mt-1">Start by drafting your first goal above.</p>
                      </div>
                    ) : (
                      <div className="grid-2">
                        {filteredGoals.map((goal) => {
                          const q1Val = goal.achievements?.['Q1 Check-in']?.actual || 'None';
                          const q1Prog = goal.achievements?.['Q1 Check-in']?.calculatedProgress !== undefined ? `${goal.achievements?.['Q1 Check-in']?.calculatedProgress}%` : '0%';
                          
                          return (
                            <div key={goal.id} className="card p-5 gap-3">
                              <div className="flex-between">
                                <span className="badge badge-completed text-[9px] uppercase tracking-wider">{goal.thrustArea}</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">{goal.weightage}% weight</span>
                                  {activeSheetStatus === 'Draft' && (
                                    <div className="flex items-center gap-1">
                                      <button 
                                        onClick={() => openEditGoalStepper(goal)} 
                                        className="text-zinc-400 hover:text-zinc-800 dark:hover:text-white cursor-pointer p-1"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button 
                                        onClick={() => handleDeleteGoal(goal.id)} 
                                        className="text-zinc-400 hover:text-rose-500 cursor-pointer p-1"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div>
                                <h4 className="font-semibold text-sm font-heading mb-1 text-zinc-900 dark:text-zinc-50">{goal.title}</h4>
                                <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{goal.description}</p>
                              </div>

                              <div className="grid-2 border-t border-[#e4e4e7] dark:border-[#27272a] pt-3 text-[11px] text-zinc-500">
                                <div>
                                  <span className="block font-semibold text-zinc-500 dark:text-zinc-400">UoM Mapping</span>
                                  <span className="text-zinc-800 dark:text-zinc-200">{goal.uom}</span>
                                </div>
                                <div>
                                  <span className="block font-semibold text-zinc-500 dark:text-zinc-400">Target Value</span>
                                  <span className="text-zinc-800 dark:text-zinc-200">{goal.target}</span>
                                </div>
                              </div>

                              <div className="flex-between border-t border-[#e4e4e7] dark:border-[#27272a] pt-3 mt-1">
                                <div className="text-[11px]">
                                  <span className="text-zinc-400 block">Q1 Actual Logged</span>
                                  <span className="font-semibold">{q1Val} ({q1Prog} progress)</span>
                                </div>
                                
                                {activeSheetStatus === 'Approved' && (
                                  <button 
                                    onClick={() => openCheckInModal(goal)}
                                    className="btn btn-primary h-8 px-3 text-xs font-semibold cursor-pointer"
                                  >
                                    Check In
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Submission control block */}
                  {activeSheetStatus === 'Draft' && (
                    <div className="flex justify-end gap-3 pt-4 border-t border-[#e4e4e7] dark:border-[#27272a]">
                      <button
                        onClick={() => triggerAiCopilot("Analyze my goals quality")}
                        className="btn bg-indigo-50 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 h-10 px-4 font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-indigo-100 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Audit Quality with AI
                      </button>
                      <button
                        onClick={handleSubmitScorecard}
                        disabled={mySumWeight !== 100}
                        className="btn btn-primary h-10 px-6 font-semibold flex items-center gap-2 cursor-pointer font-heading"
                      >
                        Submit Goal Sheet for Q1 Approval
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* MANAGER DASHBOARD CONTENT */}
              {activeRoleView === 'Manager' && (
                <div className="space-y-6">
                  
                  {/* Quick Metrics Cards */}
                  <div className="grid-3">
                    <div className="card p-4 flex flex-row items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 font-semibold">Direct Reports Audited</span>
                        <p className="text-2xl font-bold font-heading">{directReports.length} Active Employees</p>
                      </div>
                    </div>

                    <div className="card p-4 flex flex-row items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 font-semibold">Pending Approvals</span>
                        <p className="text-2xl font-bold font-heading">
                          {goals.some((g: any) => g.status === 'Pending Approval') ? '1 Goal Sheet' : '0 Goal Sheets'}
                        </p>
                      </div>
                    </div>

                    <div className="card p-4 flex flex-row items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center shrink-0">
                        <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 font-semibold">Average Team Q1 Weighted Progress</span>
                        <p className="text-2xl font-bold font-heading">57% completed</p>
                      </div>
                    </div>
                  </div>

                  {/* Team Members List Tabular Grid */}
                  <div className="table-wrapper">
                    <table className="minimal-table">
                      <thead>
                        <tr>
                          <th>Direct Report</th>
                          <th>Thrust KPIs</th>
                          <th>Locked Status</th>
                          <th>Q1 Weighted Achievement</th>
                          <th>Action Review</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDirectReports.map((member) => {
                          const memberGoals = goals.filter((g: any) => g.userId === member.id);
                          const lockedStatus = memberGoals[0]?.status || 'Draft';
                          
                          // Q1 Progress
                          let weightedProgress = 0;
                          memberGoals.forEach((g: any) => {
                            const q1 = g.achievements?.['Q1 Check-in'];
                            if (q1 && q1.calculatedProgress !== undefined) {
                              weightedProgress += Math.round((q1.calculatedProgress * g.weightage) / 100);
                            }
                          });

                          return (
                            <tr key={member.id}>
                              <td className="font-semibold">
                                <p className="text-zinc-800 dark:text-zinc-100">{member.name}</p>
                                <span className="text-[10px] text-zinc-400 font-normal">{member.title} | {departments.find(d=>d.id===member.departmentId)?.name || 'Sales'}</span>
                              </td>
                              <td>{memberGoals.length} Goals mapped</td>
                              <td>
                                <span className={`badge ${
                                  lockedStatus === 'Approved' ? 'badge-completed' :
                                  lockedStatus === 'Pending Approval' ? 'badge-inprogress' :
                                  'badge-inactive'
                                }`}>{lockedStatus}</span>
                              </td>
                              <td className="font-semibold text-zinc-800 dark:text-zinc-100">{weightedProgress}% progress</td>
                              <td>
                                <button 
                                  onClick={() => {
                                    setSelectedTeamMemberId(member.id);
                                    setManagerComment(comments[member.id]?.[settings.activeCycle] || '');
                                    setIsSlideOverOpen(true);
                                  }}
                                  className="btn btn-primary h-8 px-3 text-xs font-semibold cursor-pointer"
                                >
                                  Open Scorecard
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ADMIN DASHBOARD CONTENT */}
              {activeRoleView === 'Admin' && (
                <div className="space-y-6">
                  
                  {/* Admin Fast Control Panel */}
                  <div className="grid-3">
                    <div className="card p-4">
                      <span className="text-xs text-zinc-500 font-semibold block mb-1">Global Active Cycle Settings</span>
                      <p className="text-lg font-bold font-heading mb-3">{settings.activeCycle}</p>
                      <button 
                        onClick={handleComplianceSweep}
                        className="btn btn-primary h-8 text-xs w-full justify-center cursor-pointer font-heading"
                      >
                        Trigger AD Grace Compliance Sweep
                      </button>
                    </div>

                    <div className="card p-4">
                      <span className="text-xs text-zinc-500 font-semibold block mb-1">Excel Scorecards Export</span>
                      <p className="text-sm text-zinc-400 mb-3">Planned vs actual values mapped to relational JSON schemas.</p>
                      <button 
                        onClick={exportPlannedVsActualCsv}
                        className="btn h-8 text-xs w-full justify-center flex items-center gap-1 cursor-pointer font-heading"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export Scores CSV
                      </button>
                    </div>

                    <div className="card p-4">
                      <span className="text-xs text-zinc-500 font-semibold block mb-1">Active Directory Tree Sync</span>
                      <p className="text-xs text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                        <Check className="w-4 h-4" /> Sync active (6 identities mapped)
                      </p>
                      <span className="text-[10px] text-zinc-400 block mt-1">Alice Vance (HR) → Managers → Employees.</span>
                    </div>
                  </div>

                  {/* Active Directory reporting hierarchy visual render tree */}
                  <div className="card p-5">
                    <h3 className="text-md font-semibold tracking-tight font-heading mb-4">synced Azure Active Directory Hierarchy</h3>
                    <div className="space-y-3 pl-4 border-l border-zinc-200 dark:border-zinc-800">
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-xs text-indigo-600">
                          <Building className="w-4 h-4" />
                          <span>Alice Vance (HR & Operations Director)</span>
                        </div>
                        
                        <div className="pl-6 mt-3 space-y-4 border-l border-zinc-200 dark:border-zinc-800">
                          <div>
                            <div className="flex items-center gap-2 font-semibold text-xs">
                              <Users className="w-3.5 h-3.5 text-zinc-400" />
                              <span>John Connor (Sales & Product Manager)</span>
                            </div>
                            <div className="pl-6 mt-2 space-y-2 text-xs text-zinc-500">
                              <div className="flex-between py-1 border-b border-[#e4e4e7] dark:border-[#27272a] max-w-lg">
                                <span>Sarah Connor (Senior Sales Executive)</span>
                                <span className="badge badge-completed">Approved</span>
                              </div>
                              <div className="flex-between py-1 border-b border-[#e4e4e7] dark:border-[#27272a] max-w-lg">
                                <span>David Miller (UX Designer)</span>
                                <span className="badge badge-inprogress">Pending Approval</span>
                              </div>
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center gap-2 font-semibold text-xs">
                              <Users className="w-3.5 h-3.5 text-zinc-400" />
                              <span>Sarah Jenkins (Engineering Director)</span>
                            </div>
                            <div className="pl-6 mt-2 space-y-2 text-xs text-zinc-500">
                              <div className="flex-between py-1 border-b border-[#e4e4e7] dark:border-[#27272a] max-w-lg">
                                <span>Elena Rostova (Full Stack Engineer)</span>
                                <span className="badge badge-inactive">Draft</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Administrative override control grid */}
                  <div className="card p-5">
                    <h3 className="text-md font-semibold tracking-tight font-heading mb-3">Administrative Overrides Panel</h3>
                    <p className="text-xs text-zinc-500 mb-4">Force unlock active sheets that report to managers to permit revisions.</p>
                    
                    <div className="table-wrapper">
                      <table className="minimal-table">
                        <thead>
                          <tr>
                            <th>User Name</th>
                            <th>Current State</th>
                            <th>Hierarchy Link</th>
                            <th>Administrative Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.filter(u=>u.role==='Employee').map((emp) => {
                            const empGoals = goals.filter(g=>g.userId===emp.id);
                            const lockedStatus = empGoals[0]?.status || 'Draft';
                            
                            return (
                              <tr key={emp.id}>
                                <td className="font-semibold">{emp.name}</td>
                                <td><span className="badge badge-completed">{lockedStatus}</span></td>
                                <td className="text-xs text-zinc-400">{emp.managerName || 'HR Admin'}</td>
                                <td>
                                  <button 
                                    onClick={() => handleAdminUnlock(emp.id)}
                                    disabled={lockedStatus === 'Draft'}
                                    className="btn btn-danger h-8 text-xs cursor-pointer"
                                  >
                                    <Unlock className="w-3.5 h-3.5" />
                                    Force Unlock Sheet
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: GOAL SHEETS VIEW */}
          {activeTab === 'goals' && (
            <div className="space-y-6">
              <div className="flex-between">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight font-heading">Goal Sheets Planner</h1>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Map goals under Customer Growth, Operational Excellence, Product Innovation, or Capability Building.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => triggerAiCopilot("Analyze my goals quality")}
                    className="btn bg-indigo-50 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 h-10 px-4 font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-indigo-100 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Audit Quality with AI
                  </button>
                  {activeSheetStatus === 'Draft' && activeRoleView === 'Employee' && (
                    <button onClick={openNewGoalStepper} className="btn btn-primary cursor-pointer font-heading">
                      <Plus className="w-4 h-4" />
                      Draft Goal
                    </button>
                  )}
                </div>
              </div>

              {/* Strict weight tracker summary */}
              <div className="card p-4 bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 flex flex-col gap-3">
                <div className="flex-between text-xs">
                  <span className="font-semibold text-zinc-500">Cumulative Draft Weightage Allocated</span>
                  <span className="font-bold text-zinc-800 dark:text-zinc-100">{mySumWeight}% / 100%</span>
                </div>
                <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all ${mySumWeight === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} 
                    style={{ width: `${Math.min(100, mySumWeight)}%` }}
                  ></div>
                </div>
                <p className="text-[10px] text-zinc-400 leading-relaxed">
                  Compliance Rule: All scorecards must hold minimum 10% weight per goal and sum to exactly 100% total weightage. Maximum ceiling is 8 goals.
                </p>
              </div>

              {/* Main table listings */}
              <div className="table-wrapper">
                <table className="minimal-table">
                  <thead>
                    <tr>
                      <th>Thrust Area</th>
                      <th>Goal Title & Focus</th>
                      <th>UoM Unit</th>
                      <th>Target value</th>
                      <th>Allocated Weight</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myGoals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-zinc-400 py-12 text-xs">
                          No drafted goals exist on your Q1 card. Click "Draft Goal" to start.
                        </td>
                      </tr>
                    ) : (
                      myGoals.map((g: any) => (
                        <tr key={g.id}>
                          <td className="font-semibold text-indigo-600 text-xs">{g.thrustArea}</td>
                          <td>
                            <p className="font-semibold text-zinc-800 dark:text-zinc-100">{g.title}</p>
                            <span className="text-[10px] text-zinc-400 block line-clamp-1">{g.description}</span>
                          </td>
                          <td>{g.uom}</td>
                          <td>{g.target}</td>
                          <td className="font-bold">{g.weightage}%</td>
                          <td>
                            {activeSheetStatus === 'Draft' && activeRoleView === 'Employee' ? (
                              <div className="flex items-center gap-1.5">
                                <button onClick={() => openEditGoalStepper(g)} className="text-zinc-500 hover:text-zinc-800 dark:hover:text-white cursor-pointer">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleDeleteGoal(g.id)} className="text-zinc-500 hover:text-rose-600 cursor-pointer">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-zinc-400 font-semibold flex items-center gap-0.5">
                                <Lock className="w-3 h-3" /> Locked
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: CHECK-INS */}
          {activeTab === 'checkins' && (
            <div className="space-y-6">
              <div className="flex-between">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight font-heading text-zinc-900 dark:text-zinc-50">Quarterly Target Check-ins</h1>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">Log achievement data dynamically against locked goals. Progression is verified inline.</p>
                </div>
                <button
                  onClick={() => triggerAiCopilot("Show review check-in summary")}
                  className="btn bg-indigo-50 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 h-10 px-4 font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-indigo-100 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 animate-pulse text-indigo-600" />
                  Appraisal Summary with AI
                </button>
              </div>

              {activeSheetStatus !== 'Approved' ? (
                <div className="p-8 border border-dashed border-[#e4e4e7] dark:border-[#27272a] rounded-xl text-center max-w-lg mx-auto mt-8 bg-white dark:bg-zinc-900 shadow-sm">
                  <Lock className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                  <h4 className="font-semibold text-sm text-zinc-950 dark:text-zinc-100">Check-ins Disabled</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                    Check-ins are disabled because your Goal Sheet status is currently **{activeSheetStatus}**. Quarterly targets achievement entries are only permitted once {currentUser.managerName || 'your manager'} has approved and locked your scorecard.
                  </p>
                </div>
              ) : (
                <div className="grid-2">
                  {filteredGoals.map((goal) => {
                    const q1 = goal.achievements?.['Q1 Check-in'];
                    const actVal = q1?.actual || 'Not Entered';
                    const progVal = q1?.calculatedProgress !== undefined ? `${q1.calculatedProgress}%` : '0%';
                    
                    return (
                      <div key={goal.id} className="card p-5 gap-3">
                        <div className="flex-between">
                          <span className="badge badge-completed uppercase text-[9px] tracking-wider">{goal.thrustArea}</span>
                          <span className="text-xs font-bold text-zinc-400">{goal.weightage}% Weight</span>
                        </div>

                        <div>
                          <h4 className="font-semibold text-sm font-heading">{goal.title}</h4>
                          <span className="text-[10px] text-zinc-400 block mt-1">UoM: {goal.uom} • Targeted: {goal.target}</span>
                        </div>

                        <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-[#e4e4e7] dark:border-[#27272a] rounded-lg text-xs">
                          <div className="flex-between mb-2">
                            <span className="text-zinc-500 font-semibold">Q1 Active Check-in</span>
                            <span className="badge badge-completed">{q1?.status || 'Not Logged'}</span>
                          </div>
                          <div className="flex-between">
                            <span>Logged Reading: <strong className="text-zinc-800 dark:text-zinc-100">{actVal}</strong></span>
                            <span>Calculated Progress: <strong className="text-indigo-600">{progVal}</strong></span>
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button 
                            onClick={() => openCheckInModal(goal)}
                            className="btn btn-primary h-8 px-4 text-xs font-semibold cursor-pointer"
                          >
                            Log Q1 Achievement
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: REAL-TIME ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="flex-between">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight font-heading">Performance Progress Trends</h1>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Dynamic database-driven KPI analysis. Planned target limits vs actual logged achievements.</p>
                </div>
                <button
                  onClick={() => triggerAiCopilot("Show my dashboard insights summary")}
                  className="btn bg-indigo-50 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 h-10 px-4 font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-indigo-100 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  Explain Trends with AI
                </button>
              </div>

              {/* Client only Recharts rendering */}
              {isClient ? (
                <div className="grid-2">
                  {/* Chart 1: Progress comparison */}
                  <div className="card p-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-4 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-indigo-500" />
                      Individual Q1 Progress Scorecard Projections
                    </h4>
                    
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                          <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                          <YAxis stroke="#71717a" fontSize={11} />
                          <Tooltip />
                          <Bar dataKey="Progress" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Chart 2: Goal Distribution metrics */}
                  <div className="card p-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-4 flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-indigo-500" />
                      Thrust Areas Targets Mapping Distribution
                    </h4>
                    
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                          <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                          <YAxis stroke="#71717a" fontSize={11} />
                          <Tooltip />
                          <Line type="monotone" dataKey="Progress" stroke="#4f46e5" strokeWidth={2} activeDot={{ r: 8 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-64 border border-zinc-200 dark:border-zinc-800 rounded-lg flex items-center justify-center text-xs text-zinc-400">
                  Initializing Recharts render canvas...
                </div>
              )}

              {/* Departmental stats summary */}
              <div className="table-wrapper">
                <table className="minimal-table">
                  <thead>
                    <tr>
                      <th>Department Name</th>
                      <th>Synched Heads</th>
                      <th>Locked Scorecards</th>
                      <th>Q1 Weighted Achievement</th>
                      <th>Thrust Coverage Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="font-semibold">Sales</td>
                      <td>2 Employees</td>
                      <td>1 / 2 locked</td>
                      <td className="font-bold">114% Progress</td>
                      <td><span className="badge badge-completed">100% covered</span></td>
                    </tr>
                    <tr>
                      <td className="font-semibold">Product</td>
                      <td>1 Employee</td>
                      <td>0 / 1 locked</td>
                      <td className="font-bold">0% Progress</td>
                      <td><span className="badge badge-inprogress">Pending review</span></td>
                    </tr>
                    <tr>
                      <td className="font-semibold">Engineering</td>
                      <td>1 Employee</td>
                      <td>0 / 1 locked</td>
                      <td className="font-bold">0% Progress</td>
                      <td><span className="badge badge-inactive">Draft</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: COMPLIANCE GOVERNANCE */}
          {activeTab === 'admin' && activeRoleView === 'Admin' && (
            <div className="space-y-6">
              <div className="flex-between">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight font-heading">Security Compliance Ledger</h1>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Immutable operations audits synced directly from Postgres databases transactions.</p>
                </div>
                <button 
                  onClick={handleComplianceSweep}
                  className="btn btn-primary h-10 px-6 font-semibold flex items-center gap-1.5 cursor-pointer font-heading"
                >
                  <Clock className="w-4 h-4" />
                  Simulate Compliance Sweep
                </button>
              </div>

              {/* Audit trail list logs */}
              <div className="table-wrapper">
                <table className="minimal-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Corporate Actor</th>
                      <th>Action Context</th>
                      <th>Audit Trail Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAuditLogs.map((log: any) => (
                      <tr key={log.id}>
                        <td className="text-xs text-zinc-400">{new Date(log.timestamp).toLocaleString()}</td>
                        <td className="font-semibold text-zinc-800 dark:text-zinc-200">{log.user}</td>
                        <td>
                          <span className="badge badge-completed text-[9px] uppercase tracking-wider">{log.action}</span>
                        </td>
                        <td className="text-xs text-zinc-500 dark:text-zinc-400">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: SETTINGS VIEW */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-2xl">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight font-heading">Account Preferences</h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage your active Azure Active Directory profile settings.</p>
              </div>

              <div className="card p-6 gap-5">
                <div className="form-group">
                  <label className="form-label">AD Profile Name</label>
                  <input type="text" className="form-input" value={currentUser.name} disabled />
                </div>

                <div className="form-group">
                  <label className="form-label">Corporate Email Alias</label>
                  <input type="text" className="form-input" value={currentUser.email} disabled />
                </div>

                <div className="form-group">
                  <label className="form-label">synced Manager Hierarchy</label>
                  <input type="text" className="form-input" value={currentUser.managerName || 'Alice Vance (HR)'} disabled />
                </div>

                <div className="form-group">
                  <label className="form-label">Timezone Context</label>
                  <input type="text" className="form-input" value={currentUser.timezone} disabled />
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* --- STEPPER MODAL DIALOG (CREATE/EDIT GOAL) --- */}
      {isStepperOpen && (
        <div className="modal-backdrop">
          <div className="modal-content w-full max-w-lg mx-4">
            <div className="p-5 border-b border-[#e4e4e7] dark:border-[#27272a] bg-gray-50 dark:bg-zinc-900 flex-between">
              <h3 className="font-semibold text-sm font-heading">{editingGoal ? 'Adjust Goal Target values' : 'Draft New OKR Goal'}</h3>
              <span className="text-[10px] bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                Step {stepperStep} of 2
              </span>
            </div>

            <div className="p-5 space-y-4">
              {stepperStep === 1 ? (
                <>
                  <div className="form-group">
                    <label className="form-label">Thrust Area KPI Map</label>
                    <select
                      value={goalThrustArea}
                      onChange={(e: any) => setGoalThrustArea(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-[#e4e4e7] dark:border-[#27272a] rounded px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="Customer Growth">Customer Growth</option>
                      <option value="Operational Excellence">Operational Excellence</option>
                      <option value="Product Innovation">Product Innovation</option>
                      <option value="Capability Building">Capability Building</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Goal Title / Objective</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Scale Q1 Salesforce Lead volume by 15%"
                      value={goalTitle}
                      onChange={(e) => setGoalTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Objective Description & Focus</label>
                    <textarea
                      rows={3}
                      className="form-input"
                      placeholder="Detail outbound lead acquisition parameters and Salesforce integration tasks..."
                      value={goalDescription}
                      onChange={(e) => setGoalDescription(e.target.value)}
                      required
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label">Unit of Measurement (UoM)</label>
                    <select
                      value={goalUom}
                      onChange={(e) => setGoalUom(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-[#e4e4e7] dark:border-[#27272a] rounded px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="% (Higher is better)">% (Higher is better)</option>
                      <option value="Numeric (Higher is better)">Numeric (Higher is better)</option>
                      <option value="Numeric (Lower is better)">Numeric (Lower is better)</option>
                      <option value="Timeline">Timeline Dates Mapping</option>
                      <option value="Zero-based">Zero-based Compliance</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Target value</label>
                    {goalUom === 'Timeline' ? (
                      <input 
                        type="date" 
                        className="form-input" 
                        value={goalTarget} 
                        onChange={(e) => setGoalTarget(e.target.value)} 
                        required 
                      />
                    ) : (
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder={goalUom === 'Zero-based' ? '0' : 'e.g. 15'} 
                        value={goalTarget} 
                        onChange={(e) => setGoalTarget(e.target.value)} 
                        required 
                      />
                    )}
                  </div>

                  <div className="form-group">
                    <div className="flex-between">
                      <label className="form-label">Assigned Goal Weightage</label>
                      <span className="text-xs font-bold">{goalWeightage}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={80}
                      step={5}
                      value={goalWeightage}
                      onChange={(e) => setGoalWeightage(Number(e.target.value))}
                      className="w-full cursor-pointer accent-indigo-600"
                    />
                    <span className="text-[10px] text-zinc-400">Rule: Minimum 10% weightage allocated per goal target.</span>
                  </div>
                </>
              )}
            </div>

            <div className="p-4 border-t border-[#e4e4e7] dark:border-[#27272a] bg-gray-50 dark:bg-zinc-900 flex justify-end gap-3">
              <button 
                onClick={() => setIsStepperOpen(false)}
                className="btn text-xs cursor-pointer"
              >
                Cancel
              </button>
              
              {stepperStep === 1 ? (
                <button 
                  onClick={() => setStepperStep(2)}
                  className="btn btn-primary text-xs cursor-pointer font-heading"
                >
                  Continue to step 2
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => setStepperStep(1)}
                    className="btn text-xs cursor-pointer"
                  >
                    Back
                  </button>
                  <button 
                    onClick={handleSaveGoal}
                    className="btn btn-primary text-xs cursor-pointer font-heading"
                  >
                    Save draft goal
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- QUARTERLY CHECK-IN LOG ACHIEVEMENT MODAL --- */}
      {isCheckInOpen && selectedCheckInGoal && (
        <div className="modal-backdrop">
          <div className="modal-content w-full max-w-md mx-4">
            <div className="p-5 border-b border-[#e4e4e7] dark:border-[#27272a] bg-gray-50 dark:bg-zinc-900 flex-between">
              <h3 className="font-semibold text-sm font-heading">Log Quarterly Check-in</h3>
              <button onClick={() => setIsCheckInOpen(false)} className="text-zinc-500 hover:text-zinc-800 dark:hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 bg-indigo-50 border border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900 rounded-lg text-xs leading-relaxed text-indigo-900 dark:text-indigo-300">
                <span className="font-semibold block mb-0.5">Objective:</span>
                "{selectedCheckInGoal.title}"
                <span className="block mt-2 font-semibold">UoM Target value: <span className="font-normal">{selectedCheckInGoal.target} ({selectedCheckInGoal.uom})</span></span>
              </div>

              <div className="form-group">
                <label className="form-label">Appraisal Period</label>
                <select
                  value={checkInCycle}
                  onChange={(e) => setCheckInCycle(e.target.value)}
                  className="w-full bg-white dark:bg-zinc-900 border border-[#e4e4e7] dark:border-[#27272a] rounded px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="Q1 Check-in">Q1 Check-in</option>
                  <option value="Q2 Check-in">Q2 Check-in</option>
                  <option value="Q3 Check-in">Q3 Check-in</option>
                  <option value="Q4 Check-in">Q4 Check-in</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Actual achievement reading</label>
                {selectedCheckInGoal.uom === 'Timeline' ? (
                  <input
                    type="date"
                    className="form-input"
                    value={checkInActual}
                    onChange={(e) => setCheckInActual(e.target.value)}
                    required
                  />
                ) : (
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Input real value readings..."
                    value={checkInActual}
                    onChange={(e) => setCheckInActual(e.target.value)}
                    required
                  />
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Completion Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="p-4 border-t border-[#e4e4e7] dark:border-[#27272a] bg-gray-50 dark:bg-zinc-900 flex justify-end gap-3">
              <button onClick={() => setIsCheckInOpen(false)} className="btn text-xs cursor-pointer">
                Cancel
              </button>
              <button onClick={handleCheckInSubmit} className="btn btn-primary text-xs cursor-pointer font-heading">
                Submit progress value
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MANAGER SLIDE-OVER REVIEW PANEL --- */}
      {isSlideOverOpen && selectedReportUser && (
        <div className="modal-backdrop" onClick={() => setIsSlideOverOpen(false)}>
          <div 
            className="slide-over flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header profile */}
            <div>
              <div className="p-5 border-b border-[#e4e4e7] dark:border-[#27272a] bg-gray-50 dark:bg-zinc-900 flex-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                    {selectedReportUser.adAvatar}
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm font-heading">{selectedReportUser.name}</h3>
                    <p className="text-[10px] text-zinc-400">{selectedReportUser.title}</p>
                  </div>
                </div>
                <button onClick={() => setIsSlideOverOpen(false)} className="text-zinc-500 hover:text-zinc-800 dark:hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable member goals list details */}
              <div className="p-5 space-y-5 max-h-[460px] overflow-y-auto">
                <div className="flex-between">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Employee OKRs List</span>
                  <span className="badge badge-inprogress">{selectedReportGoals[0]?.status || 'Draft'}</span>
                </div>

                <div className="space-y-4">
                  {filteredSelectedReportGoals.map((g: any) => {
                    const isEditingOverride = overrideGoalId === g.id;
                    const q1Act = g.achievements?.['Q1 Check-in']?.actual || 'N/A';
                    
                    return (
                      <div key={g.id} className="p-3 border border-[#e4e4e7] dark:border-[#27272a] rounded-lg text-xs space-y-2">
                        <div className="flex-between">
                          <span className="badge badge-completed text-[9px] uppercase tracking-wider">{g.thrustArea}</span>
                          <span className="font-bold text-zinc-700 dark:text-zinc-300">{g.weightage}% weight</span>
                        </div>
                        
                        <p className="font-semibold text-zinc-800 dark:text-zinc-100">{g.title}</p>
                        
                        {isEditingOverride ? (
                          <div className="space-y-3 bg-gray-50 dark:bg-zinc-900 p-2.5 rounded border border-indigo-100 dark:border-indigo-900 mt-2">
                            <div className="form-group">
                              <label className="text-[10px] uppercase font-bold text-zinc-500">Override Target Value</label>
                              <input 
                                type="text" 
                                className="form-input text-xs" 
                                value={overrideTargetVal} 
                                onChange={(e)=>setOverrideTargetVal(e.target.value)} 
                              />
                            </div>
                            <div className="form-group">
                              <label className="text-[10px] uppercase font-bold text-zinc-500">Override Weight ({overrideWeightVal}%)</label>
                              <input 
                                type="range" 
                                min={10} 
                                max={80} 
                                step={5} 
                                value={overrideWeightVal} 
                                onChange={(e)=>setOverrideWeightVal(Number(e.target.value))} 
                              />
                            </div>
                            <div className="flex gap-2 justify-end pt-1">
                              <button onClick={()=>setOverrideGoalId(null)} className="btn h-7 px-2 text-[10px]">Cancel</button>
                              <button onClick={handleOverrideSubmit} className="btn btn-primary h-7 px-2 text-[10px]">Apply Override</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex-between pt-1 border-t border-zinc-100 dark:border-zinc-900 mt-1">
                            <div>
                              <p className="text-[10px] text-zinc-400">Target value: <strong className="text-zinc-700 dark:text-zinc-300">{g.target} ({g.uom})</strong></p>
                              <p className="text-[10px] text-zinc-400">Q1 Actual Logged: <strong className="text-zinc-700 dark:text-zinc-300">{q1Act}</strong></p>
                            </div>
                            {g.status !== 'Approved' && (
                              <button 
                                onClick={()=>{
                                  setOverrideGoalId(g.id);
                                  setOverrideTargetVal(g.target);
                                  setOverrideWeightVal(g.weightage);
                                }}
                                className="btn h-7 px-2.5 text-[10px] cursor-pointer"
                              >
                                Override Target
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Manager Comments area */}
                <div className="form-group border-t border-[#e4e4e7] dark:border-[#27272a] pt-4">
                  <label className="form-label">Qualitative Appraisal Comments</label>
                  <textarea
                    rows={3}
                    className="form-input text-xs"
                    placeholder="Enter actionable evaluation comments here..."
                    value={managerComment}
                    onChange={(e) => setManagerComment(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="p-4 bg-gray-50 dark:bg-zinc-900 border-t border-[#e4e4e7] dark:border-[#27272a] flex gap-3">
              <button
                onClick={() => handleManagerReject(selectedReportUser.id)}
                className="btn btn-danger grow justify-center h-10 text-xs font-semibold cursor-pointer"
              >
                Reject & Revise
              </button>
              <button
                onClick={() => handleManagerApprove(selectedReportUser.id)}
                className="btn btn-primary grow justify-center h-10 text-xs font-semibold cursor-pointer font-heading"
              >
                Approve & Lock Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- ENTERPRISE AI COPILOT WORKSPACE SIDEBAR PANEL --- */}
      {isAiPanelOpen && (
        <div className="fixed inset-y-0 right-0 w-[420px] bg-white dark:bg-zinc-950 border-l border-[#e4e4e7] dark:border-[#27272a] shadow-2xl z-50 flex flex-col transition-all duration-300 animate-slide-in">
          {/* Header */}
          <div className="p-4 border-b border-[#e4e4e7] dark:border-[#27272a] flex-between bg-zinc-50/50 dark:bg-zinc-900/30">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
                <Sparkles className="w-4 h-4 text-white animate-pulse" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 font-heading">Intentio AI Copilot</h3>
                <p className="text-[9px] text-zinc-400">Contextual Workflow Orchestrator</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400 px-1.5 py-0.5 rounded">
                {currentUser.role} View
              </span>
              <button 
                onClick={() => setIsAiPanelOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer p-1 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Console / Diagnostic Log Feed */}
          {aiConsoleLogs.length > 0 && (
            <div className="bg-zinc-950 text-zinc-300 p-2.5 font-mono text-[9px] border-b border-[#27272a] leading-relaxed max-h-24 overflow-y-auto">
              <div className="flex items-center gap-1.5 text-zinc-500 mb-1">
                <Terminal className="w-3 h-3" />
                <span>Agent Execution Ledger</span>
              </div>
              {aiConsoleLogs.map((log, idx) => (
                <div key={idx} className="flex items-start gap-1">
                  <span className="text-indigo-400 shrink-0">&gt;</span>
                  <span>{log}</span>
                </div>
              ))}
              {aiActiveTool && (
                <div className="flex items-center gap-1.5 text-yellow-400 animate-pulse mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-ping"></span>
                  <span>Invoking {aiActiveTool}...</span>
                </div>
              )}
            </div>
          )}

          {/* Chat Bubble Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-zinc-50/20 dark:bg-zinc-950/20">
            {aiChatHistory.map((msg, idx) => (
              <div 
                key={idx} 
                className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
              >
                {msg.role === 'assistant' ? (
                  <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-[10px] shrink-0 font-bold">
                    AI
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center text-[10px] shrink-0 font-bold">
                    ME
                  </div>
                )}

                <div className={`p-3 rounded-xl text-xs leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-zinc-800 text-white rounded-tr-none' 
                    : 'bg-white dark:bg-zinc-900 border border-[#e4e4e7] dark:border-[#27272a] text-zinc-800 dark:text-zinc-200 rounded-tl-none shadow-sm'
                }`}>
                  <p className="whitespace-pre-line prose dark:prose-invert max-w-none text-xs">{msg.content}</p>
                </div>
              </div>
            ))}

            {aiIsThinking && (
              <div className="flex items-center gap-2 text-zinc-400 text-[11px] animate-pulse pl-2">
                <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <span>Agent parsing intent and database metadata...</span>
              </div>
            )}
          </div>

          {/* Prompt Suggestion Cards (contextual actions) */}
          <div className="px-4 py-3 border-t border-[#e4e4e7] dark:border-[#27272a] bg-zinc-50/30 dark:bg-zinc-900/10">
            <p className="text-[9px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">Suggested Copilot Actions</p>
            <div className="grid grid-cols-2 gap-2">
              {activeRoleView === 'Employee' ? (
                <>
                  <button 
                    onClick={() => triggerAiCopilot("Auto-draft complete compliant scorecard")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <Target className="w-3.5 h-3.5 text-indigo-500" />
                      <span>🎯 Auto-Draft Card</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Auto-seed 100% compliant goals</p>
                  </button>

                  <button 
                    onClick={() => triggerAiCopilot("Analyze my goals quality")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <Award className="w-3.5 h-3.5 text-emerald-500" />
                      <span>🔍 Audit Quality</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Scan descriptions & rules</p>
                  </button>

                  <button 
                    onClick={() => triggerAiCopilot("Submit my scorecard for review")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
                      <span>📤 Submit Sheet</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Lock scorecard for review</p>
                  </button>

                  <button 
                    onClick={() => triggerAiCopilot("Show review check-in summary")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <CheckSquare className="w-3.5 h-3.5 text-indigo-500" />
                      <span>⚡ Review Summary</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Audit check-in progress</p>
                  </button>
                </>
              ) : (
                <>
                  <button 
                    onClick={() => triggerAiCopilot("Run system compliance audit check")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                      <span>🔍 Compliance Audit</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Scan all active sheets health</p>
                  </button>

                  <button 
                    onClick={() => triggerAiCopilot("Approve pending scorecard")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>✅ Approve Card</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Lock pending employee card</p>
                  </button>

                  <button 
                    onClick={() => triggerAiCopilot("Reject and revise scorecard")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <X className="w-3.5 h-3.5 text-rose-500" />
                      <span>❌ Reject & Revise</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Return card back to draft</p>
                  </button>

                  <button 
                    onClick={() => triggerAiCopilot("Show my dashboard insights summary")}
                    className="p-2 border border-[#e4e4e7] dark:border-[#27272a] hover:border-[#38bdf8] dark:hover:border-indigo-900 rounded-lg text-left bg-white dark:bg-zinc-950 transition cursor-pointer hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium text-[10px]">
                      <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
                      <span>📊 Team Insights</span>
                    </div>
                    <p className="text-[8px] text-zinc-400 mt-0.5 truncate">Fetch live direct report trends</p>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Form Input Bar */}
          <div className="p-3 border-t border-[#e4e4e7] dark:border-[#27272a] bg-white dark:bg-zinc-950 flex gap-2">
            <div className="relative flex-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-3.5 pointer-events-none" />
              <input 
                type="text" 
                placeholder="Ask AI to analyze goals, create SMART OKRs..."
                value={aiPromptInput}
                onChange={(e) => setAiPromptInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && triggerAiCopilot()}
                disabled={aiIsStreaming}
                className="form-input w-full pl-9 pr-3 h-10 text-xs bg-zinc-50 dark:bg-zinc-900 border-[#e4e4e7] dark:border-[#27272a] rounded-lg"
              />
            </div>
            <button 
              onClick={() => triggerAiCopilot()}
              disabled={aiIsStreaming || !aiPromptInput.trim()}
              className="btn btn-primary h-10 px-3 cursor-pointer shrink-0"
            >
              Send
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
