# BizPilot — Role & Permission Register (RBAC & Multi-Tenant Access Control)

**Document Version:** 1.0.0  
**Status:** Approved & Enforced  
**Applicability:** BizPilot SaaS Multi-Tenant Platform  

---

## 1. Overview & Architecture Principles

BizPilot enforces a strict **Dual-Dimension Multi-Tenant Access Control Model**:
1. **Tenant Isolation Dimension (Vertical):** Every school is an isolated organizational unit. Cross-tenant access is strictly denied at the database and guard levels via verified tenant contexts (`schoolId`) and composite foreign keys.
2. **Role & Permission Dimension (Horizontal):** Within a verified tenant context, access to resources and operations is governed by the user's active `SchoolMembership.role` and fine-grained permissions.

### Architectural Invariants
- **Platform Separation:** Platform Administrator privileges (`User.isPlatformAdmin = true`) are strictly distinct from school membership roles (`SchoolRole`). Platform admins cannot access private school tenant data simply by virtue of their global flag. Support access into a tenant requires explicit authorization, temporary scoping, and mandatory audit logging.
- **Dynamic Context Resolution:** Roles are tied to a specific `SchoolMembership` within a specific `School`. If a user is a Teacher in School A and a Parent in School B, their active permissions switch dynamically when they switch active school context (`x-school-id`).
- **Defense-in-Depth:** Frontend route protection is purely informational. All authorization decisions are strictly enforced by NestJS Guards (`JwtAuthGuard`, `TenantContextGuard`, `RolesGuard`, `PermissionsGuard`) and resource-level isolation queries in backend services.

---

## 2. Platform & Tenant Roles

| Role | Database Source | Description & Scope |
| :--- | :--- | :--- |
| **Platform Administrator** | `User.isPlatformAdmin = true` | Global operator overseeing platform infrastructure, school provisioning, billing subscriptions, and system-wide audits. Has NO default access to private school tenant data. |
| **School Administrator** | `SchoolMembership.role = SCHOOL_ADMIN` | Full administrative authority over school operations, academic setups, rosters, staff, financials, inventory, and communications within their own school tenant. |
| **Teacher** | `SchoolRole.TEACHER` | Instructional staff authorized to view student rosters, record attendance, enter grades, and message parents/students for assigned classes and subjects. |
| **Parent** | `SchoolRole.PARENT` | Guardian with access restricted exclusively to linked students (`ParentStudentLink`), including their report cards, attendance, invoices, payments, and messaging with teachers. |
| **Student** | `SchoolRole.STUDENT` | Enrolled learner with read-only access restricted strictly to their own student profile, class schedule, attendance record, published report cards, and notices. |

---

## 3. Scope Hierarchy Definitions

When defining permissions across resources, BizPilot distinguishes between six access boundaries:
- **`platform-wide`**: Applies across the entire platform (available only to Platform Administrators on platform endpoints).
- **`entire-school`**: Applies to all records belonging to the authenticated user's verified active `School`.
- **`assigned-class`**: Applies only to classes where the teacher is designated as the `ClassMaster` (`ClassMasterAssignment`).
- **`assigned-subject`**: Applies only to class-subject combinations assigned to the teacher (`TeacherAssignment`).
- **`linked-child`**: Applies strictly to students linked to the parent via `ParentStudentLink`.
- **`own-record`**: Applies strictly to the user's or student's own individual profile and data.

---

## 4. Comprehensive Role & Permission Matrix

The matrix defines permitted operations across the 19 platform resources:
- **V:** View / Read
- **C:** Create / Add
- **U:** Update / Edit
- **D:** Delete / Remove
- **A:** Approve
- **P:** Publish
- **X:** Export (PDF / Excel / CSV)
- **—:** Explicitly Denied / Not Applicable

### Detailed Resource Matrix

| Resource | Operation | Platform Admin | School Admin | Teacher | Parent | Student | Scope & Restrictions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1. Dashboard** | V | V (platform) | V (entire-school) | V (assigned-classes) | V (linked-children) | V (own-record) | Scope tailored by active membership role. |
| | C, U, D, A, P, X | — | — | — | — | — | Computed operational overview. |
| **2. School Profile** | V | V (platform-wide) | V (entire-school) | V (entire-school) | V (entire-school) | V (entire-school) | General school information (name, address, logo, currency). |
| | U | U (status/billing) | U (profile/settings) | — | — | — | Platform admin manages subscription/status; School admin manages school profile. |
| | C, D | C, D (platform) | — | — | — | — | Only platform admins can provision or delete school tenants. |
| | A, P, X | — | — | — | — | — | Not applicable. |
| **3. School Staff** | V | — | V (entire-school) | V (entire-school) | — | — | Teachers see staff directory; Parents see teacher contacts for linked children only. |
| | C, U, D | — | C, U, D | — | — | — | School admin invites, updates roles, or suspends staff memberships. |
| | A, P, X | — | X (entire-school) | — | — | — | Staff roster exportable by School Admin. |
| **4. Student Records** | V | — | V (entire-school) | V (assigned-classes) | V (linked-children) | V (own-record) | Strict resource isolation. |
| | C, U | — | C, U (entire-school) | — | — | — | Admission and roster edits restricted to School Admin. |
| | D | — | D (soft-delete) | — | — | — | Archive/soft-delete only by School Admin. |
| | A, P, X | — | X (entire-school) | X (assigned-classes) | — | — | Roster export permitted for admins and class masters. |
| **5. Class Management** | V | — | V (entire-school) | V (entire-school) | V (linked-classes) | V (own-class) | Class and arm definitions. |
| | C, U, D | — | C, U, D | — | — | — | Class structure managed by School Admin. |
| | A, P, X | — | X (entire-school) | — | — | — | Export class list. |
| **6. Subject Assignments** | V | — | V (entire-school) | V (assigned-subjects) | V (linked-subjects) | V (own-subjects) | Class subject mapping. |
| | C, U, D | — | C, U, D | — | — | — | Managed by School Admin. |
| | A, P, X | — | — | — | — | — | Not applicable. |
| **7. Attendance** | V | — | V (entire-school) | V (assigned-classes) | V (linked-children) | V (own-record) | Attendance history and totals. |
| | C, U | — | C, U (entire-school) | C, U (assigned-classes) | — | — | Teachers record for assigned classes; Admin has override authority. |
| | D | — | D (entire-school) | — | — | — | Deletion restricted to School Admin. |
| | A, P, X | — | X (entire-school) | X (assigned-classes) | — | — | Attendance report export. |
| **8. Academic Sessions** | V | — | V (entire-school) | V (entire-school) | V (entire-school) | V (entire-school) | Academic calendars, sessions, and terms. |
| | C, U, D | — | C, U, D | — | — | — | Academic calendar configured by School Admin. |
| | A, P, X | — | — | — | — | — | Not applicable. |
| **9. Assessment Schemes** | V | — | V (entire-school) | V (assigned-subjects) | — | — | Grading weightings and components. |
| | C, U, D | — | C, U, D | — | — | — | Scheme definitions managed by School Admin. |
| | A, P, X | — | — | — | — | — | Not applicable. |
| **10. Grades & Results** | V | — | V (entire-school) | V (assigned-subjects) | V (linked-children, published) | V (own-record, published) | Unreleased grades visible only to admin and grading teacher. |
| | C, U | — | C, U (entire-school) | C, U (assigned-subjects) | — | — | Teachers enter scores for their assigned subjects; Admin can edit. |
| | D | — | D (entire-school) | — | — | — | Deletion restricted to School Admin. |
| | A, P, X | — | A, P, X (entire-school) | X (assigned-subjects) | — | — | Admin approves and publishes; exports available. |
| **11. Report Cards** | V | — | V (entire-school) | V (assigned-classes) | V (linked-children, published) | V (own-record, published) | Draft cards hidden from parents/students. |
| | C, U | — | C, U (entire-school) | U (teacher comments) | — | — | Class master can enter comments; Admin generates cards. |
| | D | — | D (entire-school) | — | — | — | Only School Admin can delete generated cards. |
| | A, P, X | — | A, P, X (entire-school) | X (assigned-classes) | X (linked-children, published) | X (own-record, published) | PDF export of published report cards. |
| **12. Fees & Invoices** | V | — | V (entire-school) | — | V (linked-children) | V (own-record) | Financial records strictly isolated. Teachers have no fee visibility. |
| | C, U | — | C, U (entire-school) | — | — | — | Invoices generated by School Admin. |
| | D | — | D (void/cancel only) | — | — | — | Soft-cancel / void only with audit log. |
| | A, P, X | — | X (entire-school) | — | X (linked-children) | — | Invoice download. |
| **13. Payments** | V | — | V (entire-school) | — | V (linked-children) | V (own-record) | Receipts and payment ledger. |
| | C | — | C (record payment) | — | C (online pay - future) | — | Admin records manual payments; parent online pay in Phase 6. |
| | U, D | — | U (void/refund only) | — | — | — | Void/refund with audit log. Cannot delete payment history. |
| | A, P, X | — | X (entire-school) | — | X (linked-children) | — | Receipt export. |
| **14. Inventory** | V | — | V (entire-school) | — | — | — | Stock levels, items, and sales. |
| | C, U, D | — | C, U, D (entire-school) | — | — | — | Inventory managed exclusively by School Admin / Bursar. |
| | A, P, X | — | X (entire-school) | — | — | — | Inventory valuation export. |
| **15. Announcements** | V | — | V (entire-school) | V (scoped audience) | V (scoped audience) | V (scoped audience) | Scope enforced via AnnouncementScope enum. |
| | C, U, D | — | C, U, D (entire-school) | — | — | — | School Admin publishes notices. |
| | A, P, X | — | P (entire-school) | — | — | — | Publish notices to targeted audiences. |
| **16. Direct Messaging** | V | — | V (audit/support) | V (assigned-parents) | V (child-teachers) | — | Direct conversations between teachers and parents. |
| | C | — | — | C (message parent) | C (message teacher) | — | Teachers initiate with class parents; parents respond. |
| | U, D | — | — | — | — | — | Message history is immutable. |
| | A, P, X | — | — | — | — | — | Not applicable. |
| **17. Notifications** | V | V (platform) | V (own-alerts) | V (own-alerts) | V (own-alerts) | V (own-alerts) | System notifications scoped strictly to recipient. |
| | C, U | System | System / Mark read | System / Mark read | System / Mark read | System / Mark read | User can mark their own notifications as read. |
| | D | — | D (own-alerts) | D (own-alerts) | D (own-alerts) | D (own-alerts) | User can dismiss their own notifications. |
| | A, P, X | — | — | — | — | — | Not applicable. |
| **18. Reports** | V | V (platform metrics) | V (school reports) | V (class academic reports) | — | — | Comprehensive analytics and summary reports. |
| | C, U, D | — | — | — | — | — | Reports are dynamically generated. |
| | A, P, X | X (platform) | X (school reports) | X (class academic reports) | — | — | Export summary data. |
| **19. Account Settings** | V, U | V, U (own-profile) | V, U (own-profile) | V, U (own-profile) | V, U (own-profile) | V, U (own-profile) | Password change, contact info, profile picture. |
| | C, D | — | — | — | — | — | User accounts deactivated via admin channels only. |
| | A, P, X | — | — | — | — | — | Not applicable. |

---

## 5. Centralized Permission Registry Strings

All permissions in BizPilot are formalized as colon-delimited string constants: `<resource>:<subresource?>:<action>`.

### Platform Operations
- `platform:schools:read`
- `platform:schools:create`
- `platform:schools:update`
- `platform:schools:delete`
- `platform:users:read`
- `platform:users:manage`
- `platform:audit:read`
- `platform:support:access`

### Tenant Administration & School Profile
- `schools:profile:read`
- `schools:profile:update`
- `staff:read`
- `staff:invite`
- `staff:update`
- `staff:remove`

### Student Roster
- `students:read`
- `students:create`
- `students:update`
- `students:delete`
- `students:export`

### Enrollment & Parent Relationships
- `enrollments:read`
- `enrollments:manage`
- `parents:links:read`
- `parents:links:manage`

### Academic Structure & Classes
- `classes:read`
- `classes:create`
- `classes:update`
- `classes:delete`
- `subjects:read`
- `subjects:manage`
- `academics:sessions:read`
- `academics:sessions:manage`

### Attendance
- `attendance:read`
- `attendance:record`
- `attendance:update`
- `attendance:delete`
- `attendance:export`

### Assessment & Grading
- `assessments:schemes:read`
- `assessments:schemes:manage`
- `grades:read`
- `grades:record`
- `grades:update`
- `grades:publish`
- `report_cards:read`
- `report_cards:create`
- `report_cards:publish`
- `report_cards:export`

### Billing & Financials
- `fees:read`
- `fees:manage`
- `invoices:read`
- `invoices:create`
- `invoices:update`
- `payments:read`
- `payments:record`
- `payments:void`
- `payments:refund`

### Inventory & Stock
- `inventory:read`
- `inventory:manage`
- `inventory:transact`

### Communications
- `announcements:read`
- `announcements:publish`
- `messages:read`
- `messages:send`
- `notifications:read`

### Reports & Analytics
- `reports:academic:read`
- `reports:academic:export`
- `reports:financial:read`
- `reports:financial:export`

---

## 6. Default Role-to-Permission Mapping

```typescript
export const ROLE_PERMISSIONS: Record<SchoolRole, Permission[]> = {
  [SchoolRole.SCHOOL_ADMIN]: [
    // School Admin holds entire-school authority
    Permission.SCHOOLS_PROFILE_READ,
    Permission.SCHOOLS_PROFILE_UPDATE,
    Permission.STAFF_READ,
    Permission.STAFF_INVITE,
    Permission.STAFF_UPDATE,
    Permission.STAFF_REMOVE,
    Permission.STUDENTS_READ,
    Permission.STUDENTS_CREATE,
    Permission.STUDENTS_UPDATE,
    Permission.STUDENTS_DELETE,
    Permission.STUDENTS_EXPORT,
    Permission.CLASSES_READ,
    Permission.CLASSES_CREATE,
    Permission.CLASSES_UPDATE,
    Permission.CLASSES_DELETE,
    Permission.SUBJECTS_READ,
    Permission.SUBJECTS_MANAGE,
    Permission.ACADEMICS_SESSIONS_READ,
    Permission.ACADEMICS_SESSIONS_MANAGE,
    Permission.ATTENDANCE_READ,
    Permission.ATTENDANCE_RECORD,
    Permission.ATTENDANCE_UPDATE,
    Permission.ATTENDANCE_DELETE,
    Permission.ATTENDANCE_EXPORT,
    Permission.ASSESSMENTS_SCHEMES_READ,
    Permission.ASSESSMENTS_SCHEMES_MANAGE,
    Permission.GRADES_READ,
    Permission.GRADES_RECORD,
    Permission.GRADES_UPDATE,
    Permission.GRADES_PUBLISH,
    Permission.REPORT_CARDS_READ,
    Permission.REPORT_CARDS_CREATE,
    Permission.REPORT_CARDS_PUBLISH,
    Permission.REPORT_CARDS_EXPORT,
    Permission.FEES_READ,
    Permission.FEES_MANAGE,
    Permission.INVOICES_READ,
    Permission.INVOICES_CREATE,
    Permission.INVOICES_UPDATE,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_RECORD,
    Permission.PAYMENTS_VOID,
    Permission.PAYMENTS_REFUND,
    Permission.INVENTORY_READ,
    Permission.INVENTORY_MANAGE,
    Permission.INVENTORY_TRANSACT,
    Permission.ANNOUNCEMENTS_READ,
    Permission.ANNOUNCEMENTS_PUBLISH,
    Permission.MESSAGES_READ,
    Permission.MESSAGES_SEND,
    Permission.NOTIFICATIONS_READ,
    Permission.REPORTS_ACADEMIC_READ,
    Permission.REPORTS_ACADEMIC_EXPORT,
    Permission.REPORTS_FINANCIAL_READ,
    Permission.REPORTS_FINANCIAL_EXPORT,
  ],

  [SchoolRole.TEACHER]: [
    // Teacher permissions are subject to assigned-class and assigned-subject resource isolation
    Permission.SCHOOLS_PROFILE_READ,
    Permission.STAFF_READ,
    Permission.STUDENTS_READ, // Scoped to assigned classes
    Permission.CLASSES_READ,
    Permission.SUBJECTS_READ,
    Permission.ACADEMICS_SESSIONS_READ,
    Permission.ATTENDANCE_READ, // Scoped to assigned classes
    Permission.ATTENDANCE_RECORD, // Scoped to assigned classes
    Permission.ATTENDANCE_UPDATE, // Scoped to assigned classes
    Permission.ASSESSMENTS_SCHEMES_READ,
    Permission.GRADES_READ, // Scoped to assigned subjects
    Permission.GRADES_RECORD, // Scoped to assigned subjects
    Permission.GRADES_UPDATE, // Scoped to assigned subjects
    Permission.REPORT_CARDS_READ, // Scoped to assigned classes
    Permission.ANNOUNCEMENTS_READ,
    Permission.MESSAGES_READ, // Scoped to parents of assigned students
    Permission.MESSAGES_SEND,
    Permission.NOTIFICATIONS_READ,
    Permission.REPORTS_ACADEMIC_READ, // Scoped to assigned classes
  ],

  [SchoolRole.PARENT]: [
    // Parent permissions are strictly scoped to linked children via ParentStudentLink
    Permission.SCHOOLS_PROFILE_READ,
    Permission.STUDENTS_READ, // Scoped to linked children
    Permission.CLASSES_READ, // Scoped to linked children's classes
    Permission.ATTENDANCE_READ, // Scoped to linked children
    Permission.GRADES_READ, // Scoped to linked children, published results only
    Permission.REPORT_CARDS_READ, // Scoped to linked children, published only
    Permission.REPORT_CARDS_EXPORT,
    Permission.INVOICES_READ, // Scoped to linked children
    Permission.PAYMENTS_READ, // Scoped to linked children
    Permission.ANNOUNCEMENTS_READ, // Scoped by audience
    Permission.MESSAGES_READ, // Scoped to teachers of linked children
    Permission.MESSAGES_SEND,
    Permission.NOTIFICATIONS_READ,
  ],

  [SchoolRole.STUDENT]: [
    // Student permissions are strictly scoped to own student record
    Permission.SCHOOLS_PROFILE_READ,
    Permission.STUDENTS_READ, // Scoped to own record
    Permission.CLASSES_READ, // Scoped to own class
    Permission.ATTENDANCE_READ, // Scoped to own record
    Permission.GRADES_READ, // Scoped to own record, published results only
    Permission.REPORT_CARDS_READ, // Scoped to own record, published only
    Permission.REPORT_CARDS_EXPORT,
    Permission.INVOICES_READ, // Scoped to own fee invoices
    Permission.PAYMENTS_READ, // Scoped to own receipts
    Permission.ANNOUNCEMENTS_READ, // Scoped by audience
    Permission.NOTIFICATIONS_READ,
  ],
};
```

---

## 7. Unsupported & Future Workflows (Explicitly Flagged)

The following capabilities are marked as **NOT YET IMPLEMENTED** and must not be treated as available:
1. **Self-Service Parent Online Card Payment:** Currently, payment recording is manual via School Administrator (`payments:record`). Direct online checkout integration is planned for Phase 6.
2. **Student Direct Messaging:** Direct conversation (`DirectConversation`) is currently schema-constrained between Parent and Teacher. Students do not have messaging capabilities.
3. **Automated Report Card Publishing:** Report cards require manual generation and explicit publication (`ReportCardStatus.PUBLISHED`) by a School Admin before becoming visible to parents or students.
4. **Platform Support Impersonation Without Audit:** Platform administrators cannot silently view or modify school tenant records. All cross-tenant support sessions require explicit logging in `AuditLog`.
