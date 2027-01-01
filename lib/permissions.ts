export interface PermissionDefinition {
  key: string;
  label: string;
  description: string;
  group: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  // Orders — Viewing
  {
    key: 'orders:view_rooms',
    label: 'View Room Orders',
    description: 'See incoming and active room reservations',
    group: 'Orders & Reservations',
  },
  {
    key: 'orders:view_kitchen',
    label: 'View Kitchen / Food Orders',
    description: 'See incoming food and internal kitchen orders',
    group: 'Orders & Reservations',
  },
  {
    key: 'orders:view_services',
    label: 'View Service (Cash Point), Tickets & Gym Orders',
    description: 'See Service (Cash Point) bookings, gate tickets, activities & gym orders',
    group: 'Orders & Reservations',
  },
  {
    key: 'orders:view_minimart',
    label: 'View Mini Mart / Seller Orders',
    description: 'See Mini Mart product orders',
    group: 'Orders & Reservations',
  },

  // Orders — Actions
  {
    key: 'orders:create_room',
    label: 'Create Room Reservations',
    description: 'Create manual / walk-in room bookings for guests',
    group: 'Order Actions',
  },
  {
    key: 'orders:create_food',
    label: 'Create Food / Kitchen Orders',
    description: 'Create manual / walk-in food orders from kitchen portal',
    group: 'Order Actions',
  },
  {
    key: 'orders:create_service',
    label: 'Create Service (Cash Point) / Walk-in Orders',
    description: 'Create manual Service (Cash Point), ticket, or general orders',
    group: 'Order Actions',
  },
  {
    key: 'orders:confirm',
    label: 'Confirm & Complete Orders',
    description: 'Approve, confirm, and mark customer orders as completed',
    group: 'Order Actions',
  },
  {
    key: 'orders:cancel',
    label: 'Cancel & Delete Orders',
    description: 'Cancel or permanently delete customer orders',
    group: 'Order Actions',
  },
  {
    key: 'orders:chat',
    label: 'Reply in Order Chats',
    description: 'Open guest order chats and reply to customers',
    group: 'Order Actions',
  },

  // Catalog & Operations
  {
    key: 'rooms:manage',
    label: 'Manage Rooms',
    description: 'Add, edit, delete rooms and toggle room availability',
    group: 'Catalog & Operations',
  },
  {
    key: 'kitchen:manage',
    label: 'Manage Kitchen & Mini Mart Items',
    description: 'Add, edit, delete, and toggle food / Mini Mart items',
    group: 'Catalog & Operations',
  },
  {
    key: 'services:manage',
    label: 'Manage Service (Cash Point) Catalog',
    description: 'Add, edit, delete Service (Cash Point) items & gallery items',
    group: 'Catalog & Operations',
  },
  {
    key: 'activities:manage',
    label: 'Manage Activities & Events',
    description: 'Add, edit, and delete hotel activities, events, and leisure packages',
    group: 'Catalog & Operations',
  },
  {
    key: 'community:post',
    label: 'Create Community Posts',
    description: 'Publish announcements, photos, and updates to the Community Feed',
    group: 'Catalog & Operations',
  },

  // Gym & Fitness
  {
    key: 'gym:activate',
    label: 'Activate / Approve Gym Memberships',
    description: 'Approve or reject pending gym registrations and subscriptions',
    group: 'Gym & Fitness',
  },
  {
    key: 'gym:manage',
    label: 'Manage Gym Operations',
    description: 'Create gym members, view gym analytics, scan attendance & delete memberships',
    group: 'Gym & Fitness',
  },

  // Staff & Management
  {
    key: 'attendance:manage',
    label: 'Scan & Manage Staff Attendance',
    description: 'Scan staff QR codes, check-in/out staff, and edit attendance logs',
    group: 'Staff & Management',
  },
  {
    key: 'staff:manage',
    label: 'Manage Staff Directory',
    description: 'View, add, edit, and manage staff profiles in the directory',
    group: 'Staff & Management',
  },
  {
    key: 'staff:id_cards',
    label: 'Staff ID Cards & QR Codes',
    description: 'Generate, preview, print, and download official staff ID cards and QR codes',
    group: 'Staff & Management',
  },
  {
    key: 'staff:banking',
    label: 'Bank, Salary & Banking',
    description: 'View and edit staff bank accounts, monthly salary schedules, and payment records',
    group: 'Staff & Management',
  },
  {
    key: 'staff:documents',
    label: 'Staff Documents',
    description: 'View, upload, and download staff documents, certificates, and credentials',
    group: 'Staff & Management',
  },
  {
    key: 'staff:submissions',
    label: 'Profile Submissions',
    description: 'Review, approve, or reject staff onboarding forms and profile update submissions',
    group: 'Staff & Management',
  },
  {
    key: 'staff:requests',
    label: 'Loans & Leave Requests',
    description: 'View loan & leave history and approve/reject staff salary loans and leave applications',
    group: 'Staff & Management',
  },
  {
    key: 'payroll:manage',
    label: 'Manage Payroll & Paystack Disbursement',
    description: 'Sync Paystack bank recipients and disburse bulk monthly salary payouts',
    group: 'Staff & Management',
  },
  {
    key: 'inventory:manage',
    label: 'Manage Inventory & Supplies',
    description: 'Add/edit/delete inventory stock, supply logs & AI table extraction',
    group: 'Staff & Management',
  },
  {
    key: 'sellers:track_sales',
    label: 'Track Seller Sales & Remaining Stock',
    description: 'View seller sales records (Cash, POS/Transfer, Paystack) and track issued vs sold vs remaining stock per seller',
    group: 'Staff & Management',
  },

  // Executive & Admin
  {
    key: 'analytics:view',
    label: 'View Dashboard & Revenue Analytics',
    description: 'View hotel revenue figures, daily/monthly metrics & analytics charts',
    group: 'Executive & Admin',
  },
  {
    key: 'communication:broadcast',
    label: 'Send Group Broadcasts & Staff Messaging',
    description: 'Create staff group chats and send IT/Management broadcasts',
    group: 'Executive & Admin',
  },
  {
    key: 'whatsapp:manage',
    label: 'WhatsApp Bot Hub & Broadcasts',
    description: 'View all WhatsApp bot users, messages, top order leaderboard, pause/resume bot, and send broadcasts with files',
    group: 'Executive & Admin',
  },
  {
    key: 'users:manage',
    label: 'Manage Users & Access Control',
    description: 'View all users, edit user roles, and tick/untick staff access checkboxes',
    group: 'Executive & Admin',
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.map((p) => p.key);

export const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  admin: [...ALL_PERMISSION_KEYS],
  super_admin: [...ALL_PERMISSION_KEYS],
  director: [...ALL_PERMISSION_KEYS],
  general_manager: [...ALL_PERMISSION_KEYS],
  manager: [
    'analytics:view',
    'orders:view_rooms',
    'orders:view_kitchen',
    'orders:view_services',
    'orders:view_minimart',
    'orders:create_room',
    'orders:create_food',
    'orders:create_service',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'rooms:manage',
    'kitchen:manage',
    'services:manage',
    'activities:manage',
    'gym:activate',
    'gym:manage',
    'attendance:manage',
    'staff:manage',
    'staff:requests',
    'payroll:manage',
    'inventory:manage',
    'sellers:track_sales',
    'communication:broadcast',
    'users:manage',
  ],
  management: [
    'analytics:view',
    'orders:view_rooms',
    'orders:view_kitchen',
    'orders:view_services',
    'orders:view_minimart',
    'orders:create_room',
    'orders:create_food',
    'orders:create_service',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'rooms:manage',
    'kitchen:manage',
    'services:manage',
    'activities:manage',
    'gym:activate',
    'gym:manage',
    'attendance:manage',
    'staff:manage',
    'staff:requests',
    'payroll:manage',
    'inventory:manage',
    'sellers:track_sales',
    'communication:broadcast',
    'users:manage',
  ],
  reception: [
    'orders:view_rooms',
    'orders:view_kitchen',
    'orders:create_room',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'rooms:manage',
  ],
  kitchen: [
    'orders:view_kitchen',
    'orders:create_food',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'kitchen:manage',
  ],
  services: [
    'orders:view_services',
    'orders:create_service',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'services:manage',
    'activities:manage',
    'gym:activate',
  ],
  seller: [
    'orders:view_minimart',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'kitchen:manage',
  ],
  vendor: [
    'orders:view_minimart',
    'orders:confirm',
    'orders:cancel',
    'orders:chat',
    'kitchen:manage',
  ],
  staff: [],
  user: [],
};

export function isFullAdmin(user: any): boolean {
  const role = String(user?.role || '').toLowerCase().trim();
  return role === 'admin' || role === 'super_admin';
}

export function getStaffProfileKey(user: any): string {
  const role = String(user?.role || 'user').toLowerCase().trim();
  if (role === 'support') {
    const st = String(user?.supportType || '').toLowerCase().trim();
    if (st === 'reception' || st === 'kitchen' || st === 'services') return st;
    return 'reception';
  }
  return role;
}

export function getStaffProfileLabel(user: any): string {
  const key = getStaffProfileKey(user);
  const labels: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    director: 'Director',
    general_manager: 'General Manager',
    manager: 'Manager',
    management: 'Management',
    reception: 'Reception Staff',
    kitchen: 'Kitchen Staff',
    services: 'Service (Cash Point) Staff',
    seller: 'Mini Mart Seller',
    vendor: 'Vendor',
    staff: 'Staff',
    user: 'Customer',
  };
  return labels[key] || key;
}

export function getDefaultPermissionsForUser(user: any): string[] {
  const key = getStaffProfileKey(user);
  return [...(ROLE_DEFAULT_PERMISSIONS[key] || [])];
}

export function getEffectivePermissions(user: any): string[] {
  if (!user) return [];
  if (user.permissionsConfigured === true) {
    return Array.isArray(user.permissions) ? user.permissions : [];
  }
  if (Array.isArray(user.effectivePermissions)) return user.effectivePermissions;
  if (isFullAdmin(user)) return [...ALL_PERMISSION_KEYS];
  return getDefaultPermissionsForUser(user);
}

export function hasAnyPermission(user: any, ...keys: string[]): boolean {
  if (!user) return false;
  if (keys.length === 0) return true;
  if (user.permissionsConfigured !== true && isFullAdmin(user)) return true;
  const effective = getEffectivePermissions(user);
  return keys.some((k) => effective.includes(k));
}

export const ADMIN_ROUTE_PERMISSIONS: Record<string, string[]> = {
  '/': ['analytics:view', 'orders:view_rooms', 'orders:view_kitchen', 'orders:view_services', 'orders:view_minimart'],
  '/access-control': ['users:manage'],
  '/users': ['users:manage'],
  '/staffs': [
    'staff:manage',
    'staff:id_cards',
    'staff:banking',
    'staff:documents',
    'staff:submissions',
    'staff:requests',
    'payroll:manage',
  ],
  '/gym': ['gym:manage', 'gym:activate'],
  '/communication': ['communication:broadcast', 'orders:chat'],
  '/whatsapp-bot': ['whatsapp:manage', 'communication:broadcast'],
  '/sellers': ['kitchen:manage', 'orders:view_minimart', 'users:manage'],
  '/attendance': ['attendance:manage'],
  '/orders': ['orders:view_rooms', 'orders:view_kitchen', 'orders:view_services', 'orders:view_minimart', 'orders:confirm', 'orders:cancel'],
  '/minimart': ['kitchen:manage'],
  '/inventory': ['inventory:manage', 'sellers:track_sales'],
  '/services': ['services:manage'],
  '/rooms': ['rooms:manage'],
  '/activities': ['activities:manage', 'services:manage'],
};
