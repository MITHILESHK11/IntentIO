"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  Target, Sparkles, Shield, BarChart3, Users, Clock, 
  ArrowRight, Check, HelpCircle, UserCheck, MessageSquare, 
  Layers, Lock, Play, Kanban, CheckSquare 
} from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();
  const [activeWorkflowTab, setActiveWorkflowTab] = useState<'employee' | 'manager' | 'admin'>('employee');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const workflowTabs = [
    {
      id: 'employee' as const,
      label: 'Employee Flow',
      title: 'Craft precise OKR Goal Sheets with auto-save',
      description: 'Progressively structure goals in a 2-step setup. Maintain strict 100% capacity balance, assign key targets, and check in quarterly with custom UoM math models.',
      features: [
        'Automated stepper validation ensuring weightages equal exactly 100%.',
        'Progress calculations mapped to percentages, timeline dates, and zero-based compliance.',
        'Continuous draft saves preventing any loss of operational progress.',
        'Teams-triggered notifications containing active deep-links to specific OKR tabs.'
      ],
      avatarLabel: 'SC',
      actorName: 'Sarah Connor',
      actorRole: 'Senior Sales Executive'
    },
    {
      id: 'manager' as const,
      label: 'Manager Review',
      title: 'Review team performance in a slide-out drawer',
      description: 'Audit team progress metrics instantly. Adjust targets dynamically in tables, provide actionable qualitative comments, and lock scorecards upon approval.',
      features: [
        'Side-by-side comparative views of team quarterly progress weights.',
        'One-click slide-over panels for deep goal details without leaving the screen.',
        'Inline manager target & weight overrides with automated audit tracking.',
        'Seamless draft unlock capabilities allowing rapid revisions.'
      ],
      avatarLabel: 'JC',
      actorName: 'John Connor',
      actorRole: 'Sales & Product Manager'
    },
    {
      id: 'admin' as const,
      label: 'Admin Governance',
      title: 'Maintain governance compliance across hierarchies',
      description: 'Monitor direct reporting chains synced from Azure Active Directory. Trigger system-wide grace compliance sweeps and review immutable transaction logs.',
      features: [
        'Dynamic organization tree rendering supporting multi-tier reporting.',
        'Compliance sweep triggers raising escalation warnings (Level 2 & 3).',
        'Immutable admin overrides ledger satisfying corporate audit logs.',
        'Flexible cycle setting and automatic notification reminder schedules.'
      ],
      avatarLabel: 'AV',
      actorName: 'Alice Vance',
      actorRole: 'HR & Operations Director'
    }
  ];

  const activeTabDetails = workflowTabs.find(t => t.id === activeWorkflowTab)!;

  const faqs = [
    {
      q: 'How does the 100% weightage validation model work?',
      a: 'To guarantee that employees are focused on core objectives, the system prevents submitting Goal Sheets for manager approval unless the cumulative weightage of all goals equals exactly 100%. Each individual goal must carry at least a 10% weightage guardrail, and a maximum ceiling of 8 goals is strictly enforced.'
    },
    {
      q: 'What mathematical progression units (UoMs) are supported?',
      a: 'We support four distinct scoring engines: percentage/numeric models where higher readings are better, latency models where lower readings are better (e.g. response times), zero-based absolute compliance (100% or 0%), and timeline dates where tardiness triggers a daily 5% progress decay penalty.'
    },
    {
      q: 'Can the system be connected to Microsoft Entra ID and Teams?',
      a: 'Yes, the portal includes an interactive Microsoft Entra ID SSO simulator that reads direct reporting trees directly from Azure Active Directory attributes. It also integrates a Teams notification channel simulator with live deep-linking for seamless review loops.'
    },
    {
      q: 'Is there an immutable trail for compliance auditing?',
      a: 'Absolutely. Every action—ranging from a manager overriding a weightage, an admin settings adjustment, to goal submissions and check-in accomplishments—is recorded in a central immutable database ledger, complete with actor identity, timestamp, action type, and details.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#18181b] dark:bg-[#09090b] dark:text-[#f4f4f5] font-sans antialiased">
      
      {/* Sleek Top Navigation */}
      <nav className="navbar fixed top-0 left-0 right-0 border-b border-[#e4e4e7] dark:border-[#27272a] bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md px-6 md:px-12">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-lg">IN</div>
          <span className="font-semibold tracking-tight text-lg font-heading">INTENTIO</span>
        </div>
        
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition">
            Sign In
          </Link>
          <button 
            onClick={() => router.push('/login')} 
            className="btn btn-primary text-xs cursor-pointer font-heading"
          >
            Get Started
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6 md:px-12 max-w-6xl mx-auto flex flex-col items-center text-center relative overflow-hidden">
        {/* Decorative Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-100 dark:border-indigo-900/30 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-6 animate-pulse">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Modern OKR & Goal Setting Platform</span>
        </div>

        <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-heading leading-tight max-w-4xl mb-6">
          The structured goal tracking portal for high-performance teams.
        </h1>
        
        <p className="text-zinc-600 dark:text-zinc-400 text-sm md:text-base leading-relaxed max-w-2xl mb-10">
          Eliminate manual spreadsheet reviews and alignment blind spots. Empower employees, managers, and HR directors to collaborate with real-time auditability, mathematically precise progress updates, and secure active directory mapping.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 mb-16">
          <button 
            onClick={() => router.push('/login')} 
            className="btn btn-primary h-11 px-6 font-semibold flex items-center gap-2 cursor-pointer font-heading"
          >
            Launch Live Demo
            <ArrowRight className="w-4 h-4" />
          </button>
          <Link 
            href="#workflow" 
            className="btn h-11 px-6 font-semibold flex items-center justify-center gap-2 hover:bg-zinc-50 dark:hover:bg-zinc-900"
          >
            See How It Works
          </Link>
        </div>

        {/* Hero Interactive Dashboard Mockup Preview */}
        <div className="w-full max-w-5xl rounded-xl border border-[#e4e4e7] dark:border-[#27272a] shadow-2xl bg-zinc-50 dark:bg-zinc-900/50 p-3 overflow-hidden">
          <div className="rounded-lg border border-[#e4e4e7] dark:border-[#27272a] bg-white dark:bg-zinc-950 p-6 flex flex-col text-left">
            <div className="flex-between border-b border-[#e4e4e7] dark:border-[#27272a] pb-4 mb-6">
              <div>
                <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Active Workspace</span>
                <h4 className="text-lg font-semibold tracking-tight font-heading">Performance Alignment Review</h4>
              </div>
              <div className="flex items-center gap-3">
                <span className="badge badge-completed">Locked</span>
                <span className="text-xs text-zinc-500">Demo Cycle: Q1 Check-in</span>
              </div>
            </div>

            <div className="grid-3 mb-6">
              <div className="card p-4">
                <span className="text-xs font-semibold text-zinc-500">Sarah Connor</span>
                <p className="text-2xl font-semibold font-heading text-zinc-800 dark:text-zinc-100">114% Progress</p>
                <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full" style={{ width: '57%' }}></div>
                </div>
                <span className="text-[10px] text-zinc-400">3 goals mapped • Approved</span>
              </div>

              <div className="card p-4">
                <span className="text-xs font-semibold text-zinc-500">David Miller</span>
                <p className="text-2xl font-semibold font-heading text-zinc-800 dark:text-zinc-100">Pending Review</p>
                <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-amber-500 h-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-[10px] text-zinc-400">2 goals mapped • Pending Approval</span>
              </div>

              <div className="card p-4">
                <span className="text-xs font-semibold text-zinc-500">Elena Rostova</span>
                <p className="text-2xl font-semibold font-heading text-zinc-800 dark:text-zinc-100">Draft Status</p>
                <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-zinc-300 h-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-[10px] text-zinc-400">2 goals mapped • Working Draft</span>
              </div>
            </div>
            
            <div className="table-wrapper">
              <table className="minimal-table">
                <thead>
                  <tr>
                    <th>Direct Report</th>
                    <th>Thrust KPIs</th>
                    <th>Weight</th>
                    <th>Q1 Actual</th>
                    <th>Achievement Score</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="font-semibold">Sarah Connor</td>
                    <td>Increase Q1 Sales Revenue by 15%</td>
                    <td>40%</td>
                    <td>16.5%</td>
                    <td><span className="text-emerald-600 font-semibold">110% score</span></td>
                  </tr>
                  <tr>
                    <td className="font-semibold">Sarah Connor</td>
                    <td>Reduce Lead Response TAT to 24h</td>
                    <td>30%</td>
                    <td>20.0h</td>
                    <td><span className="text-emerald-600 font-semibold">120% score</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase Grid */}
      <section className="bg-zinc-50 dark:bg-zinc-900/30 py-20 border-y border-[#e4e4e7] dark:border-[#27272a]">
        <div className="max-w-6xl mx-auto px-6 md:px-12">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-3xl font-bold tracking-tight font-heading mb-4">Engineered for robust operational governance.</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
              No generic widgets or crowded admin templates. A cohesive set of modular SaaS features focused purely on transparency, mathematical targets, and security.
            </p>
          </div>

          <div className="grid-3">
            <div className="card p-6 gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
                <Target className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h4 className="font-semibold font-heading mb-2 text-zinc-800 dark:text-zinc-100">Dynamic 100% Allocator</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Real-time validation during goal editing checks that all individual objectives combine to exactly 100% capacity balance, enforcing corporate alignment.
                </p>
              </div>
            </div>

            <div className="card p-6 gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h4 className="font-semibold font-heading mb-2 text-zinc-800 dark:text-zinc-100">Multi-UoM Progression Math</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Built-in mathematical calculations for Higher-is-better, Lower-is-better, date decays overdue, and Zero-based compliance targets.
                </p>
              </div>
            </div>

            <div className="card p-6 gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
                <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h4 className="font-semibold font-heading mb-2 text-zinc-800 dark:text-zinc-100">Azure Active Directory Sync</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Dynamic visual mapping of organizational trees directly reflecting manager relationships, with secure Entra ID single sign-on simulations.
                </p>
              </div>
            </div>

            <div className="card p-6 gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
                <Shield className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h4 className="font-semibold font-heading mb-2 text-zinc-800 dark:text-zinc-100">Immutable Transaction Logs</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Central relational database tracking ledger. Every single goal submission, check-in completion, or manager override is recorded in an audit trail.
                </p>
              </div>
            </div>

            <div className="card p-6 gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
                <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h4 className="font-semibold font-heading mb-2 text-zinc-800 dark:text-zinc-100">Grace Escalation Sweeper</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Run simulated grace-period sweeps to automatically identify overdue sheets and raise Escalation level 2 or 3 notices across the organization.
                </p>
              </div>
            </div>

            <div className="card p-6 gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h4 className="font-semibold font-heading mb-2 text-zinc-800 dark:text-zinc-100">Real-time Teams Sync</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Trigger teams channel alerts with built-in deep links, directing employees or managers to the exact item detail requiring immediate action.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Based Workflow Tabs */}
      <section id="workflow" className="py-20 px-6 md:px-12 max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">Interactive Workflows</span>
          <h2 className="text-3xl font-bold tracking-tight font-heading mt-2 mb-4">Tailored dashboards for every corporate actor.</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Click on a workflow profile below to preview the customized visual interfaces and key functional constraints built into the platform.
          </p>
        </div>

        {/* Tabs switcher */}
        <div className="flex border-b border-[#e4e4e7] dark:border-[#27272a] mb-12 justify-center">
          {workflowTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveWorkflowTab(tab.id)}
              className={`pb-4 px-6 font-heading text-sm font-semibold border-b-2 transition-all cursor-pointer ${
                activeWorkflowTab === tab.id 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-zinc-400 hover:text-zinc-800 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content area */}
        <div className="flex flex-col md:flex-row gap-12 items-center">
          <div className="w-full md:w-1/2">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{activeTabDetails.actorRole} View</span>
            <h3 className="text-2xl font-semibold tracking-tight font-heading mt-2 mb-4 text-zinc-800 dark:text-zinc-100">
              {activeTabDetails.title}
            </h3>
            <p className="text-zinc-500 dark:text-zinc-400 text-sm leading-relaxed mb-6">
              {activeTabDetails.description}
            </p>
            
            <ul className="space-y-3">
              {activeTabDetails.features.map((feat, idx) => (
                <li key={idx} className="flex gap-2 items-start text-xs text-zinc-600 dark:text-zinc-400">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="w-full md:w-1/2 p-6 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-[#e4e4e7] dark:border-[#27272a]">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200 flex items-center justify-center font-bold text-xs">
                {activeTabDetails.avatarLabel}
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{activeTabDetails.actorName}</p>
                <p className="text-[10px] text-zinc-400">{activeTabDetails.actorRole}</p>
              </div>
            </div>

            <div className="p-4 rounded-md bg-white dark:bg-zinc-950 border border-[#e4e4e7] dark:border-[#27272a] text-xs">
              <div className="flex-between mb-3 pb-2 border-b border-zinc-100 dark:border-zinc-900">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">Live Workspace Status</span>
                <span className="badge badge-inprogress">Draft</span>
              </div>
              <p className="text-[10px] text-zinc-500 leading-relaxed mb-4">
                "Creating goal sheet: Ensure that targets map directly to the Customer Growth thrust area. Weight allocation must be exactly 100%."
              </p>
              <div className="flex gap-2">
                <div className="w-full bg-indigo-50 border border-indigo-200 text-indigo-700 p-2 rounded text-center text-[10px] font-bold dark:bg-indigo-950/20 dark:border-indigo-900 dark:text-indigo-300">
                  Step 1: Info & Scope
                </div>
                <div className="w-full bg-zinc-50 border border-zinc-200 text-zinc-400 p-2 rounded text-center text-[10px] dark:bg-zinc-900 dark:border-zinc-800">
                  Step 2: Weights & Targets
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Testimonial Section */}
      <section className="bg-zinc-50 dark:bg-zinc-900/30 py-20 border-t border-b border-[#e4e4e7] dark:border-[#27272a]">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">Enterprise Testimonial</span>
          <h2 className="text-3xl font-bold tracking-tight font-heading mt-2 mb-10">What our operations team says.</h2>
          
          <figure className="max-w-2xl mx-auto">
            <blockquote className="text-zinc-700 dark:text-zinc-300 text-base italic leading-relaxed mb-6">
              "Intentio eliminated the operational overhead of piecing together spreadsheet goal sheets at quarterly appraisal cycles. With dynamic locked statuses, direct active directory manager trees, and built-in progression math, our goal alignment auditing has become entirely seamless."
            </blockquote>
            <figcaption className="flex items-center justify-center gap-3">
              <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">AV</div>
              <div className="text-left">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">Alice Vance</p>
                <p className="text-[10px] text-zinc-400">HR & Corporate Operations Director</p>
              </div>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* FAQ Accordion Section */}
      <section className="py-20 px-6 md:px-12 max-w-3xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold tracking-tight font-heading mb-4">Frequently Asked Questions</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Everything you need to know about the goal lifecycle validations and rules.</p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => (
            <div 
              key={idx} 
              className="border border-[#e4e4e7] dark:border-[#27272a] rounded-lg overflow-hidden bg-white dark:bg-zinc-950 transition-all"
            >
              <button
                onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                className="w-full text-left p-5 flex items-center justify-between font-semibold font-heading text-sm text-zinc-800 dark:text-zinc-200 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span>{faq.q}</span>
                <HelpCircle className={`w-4 h-4 text-indigo-600 transition-transform ${expandedFaq === idx ? 'rotate-180' : ''}`} />
              </button>
              
              {expandedFaq === idx && (
                <div className="p-5 border-t border-[#e4e4e7] dark:border-[#27272a] text-xs leading-relaxed text-zinc-500 dark:text-zinc-400 bg-gray-50 dark:bg-zinc-900/50">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 text-center relative overflow-hidden bg-indigo-900 text-white">
        <div className="max-w-4xl mx-auto px-6 relative z-10 flex flex-col items-center">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight font-heading leading-tight max-w-2xl mb-6">
            Ready to experience structured performance alignment?
          </h2>
          <p className="text-indigo-200 text-sm leading-relaxed max-w-xl mb-8">
            Sign in as an Employee, Manager, or Admin instantly to review active dashboards, override target achievements, and log check-in scorecards.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="btn h-12 px-8 bg-white text-indigo-900 border-none hover:bg-gray-100 font-semibold cursor-pointer font-heading"
          >
            Launch Aligned Workspace
          </button>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="py-12 border-t border-[#e4e4e7] dark:border-[#27272a] px-6 md:px-12 bg-white dark:bg-zinc-950">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center text-white font-bold text-xs">IN</div>
            <span className="font-semibold text-xs tracking-tight font-heading">INTENTIO</span>
          </div>
          
          <div className="text-[10px] text-zinc-400 dark:text-zinc-600 text-center">
            <p>© 2026 Intentio Inc. Structured Performance Governance Portal. Fully compliant with modern Next.js 15 full-stack standards.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
