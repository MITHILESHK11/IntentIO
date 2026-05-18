import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email('Please enter a valid corporate email address (e.g. name@intentio.com)'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  rememberMe: z.boolean().optional()
});

export const GoalSchema = z.object({
  id: z.string().optional(),
  thrustArea: z.enum(['Customer Growth', 'Operational Excellence', 'Product Innovation', 'Capability Building']),
  title: z.string().min(5, 'Goal title must be at least 5 characters long').max(100, 'Title cannot exceed 100 characters'),
  description: z.string().min(10, 'Please provide a clear description of the goal (min 10 chars)'),
  uom: z.enum(['% (Higher is better)', 'Numeric (Lower is better)', 'Numeric (Higher is better)', 'Timeline', 'Zero-based']),
  target: z.union([z.number(), z.string()]).refine(val => {
    if (typeof val === 'string' && val.trim() === '') return false;
    return true;
  }, 'Target value is required'),
  weightage: z.number().min(10, 'Each goal must carry a minimum weight of 10%').max(80, 'A single goal cannot exceed 80% weightage'),
  isShared: z.boolean().default(false),
  primaryOwnerId: z.string().optional(),
  linkedFromId: z.string().optional().nullable(),
  status: z.string().default('Draft')
});

export const CheckInSchema = z.object({
  actual: z.union([z.number(), z.string()]).refine(val => {
    if (typeof val === 'string' && val.trim() === '') return false;
    return true;
  }, 'Actual achievement reading is required'),
  date: z.string().min(10, 'Please select a valid achievement completion date')
});

export type LoginInput = z.infer<typeof LoginSchema>;
export type GoalInput = z.infer<typeof GoalSchema>;
export type CheckInInput = z.infer<typeof CheckInSchema>;
