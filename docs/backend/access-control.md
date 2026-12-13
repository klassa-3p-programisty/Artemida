# Artemida — Access Control Policy

**Status:** Proposed for Team Lead approval · 2026-12-02  
**Scope:** BE-004 / USER-005, AUTH-007, SEC-003, SEC-004; future learning APIs BE-012–018.  
**Sources:** Sprint 1 Backend specification (BE-004), product backlog (`Анализ проекта и вопросы.txt`), Sprint 2 Backend specification, `Developing/prisma/schema.prisma` reviewed on 2026-12-02.

This policy defines intended permissions, not a claim that they are implemented. Future features remain subject to sprint scope. Rules marked proposed resolve gaps in the backlog and require approval.

## 1. Authorization model

Use role-based access control (RBAC) together with object-level authorization. A role grants an action; ownership, class assignment or membership grants access to a particular record. Deny by default. Never trust a role, owner ID or class ID supplied by the client as proof of authorization.

- `ADMIN`: account and school administration; no automatic access to private chats or academic content.
- `TEACHER`: teaching contexts assigned through `TeacherAssignment`; owns tasks created in those contexts.
- `STUDENT`: own profile, current class, own submissions and grades, authorized group work.
- `TESTER`: schema role without defined product permissions. Proposed: deny business endpoints by default; QA uses separate synthetic Student/Teacher/Admin accounts in a test environment. No production bypass.

Resolve the authenticated actor from a validated session and current `User` record. Reject expired, revoked or deleted sessions and deleted or blocked users. `PENDING` / `mustChangePassword` accounts may only complete the restricted initial-password flow and logout; activate only after successful required password change. Public login and password-recovery request endpoints remain separately protected by validation and rate limits.

## 2. Permission matrix

R = read, C = create, U = update, D = soft delete, — = denied. All grants are scoped; no implicit grant for unspecified actions. Administrative account creation is limited to Student/Teacher unless a separate privileged provisioning policy is approved.

| Resource / action | STUDENT | TEACHER | ADMIN | TESTER |
|---|---|---|---|---|
| Own account/profile | R; own password change | R; U permitted profile fields; own password change | R; own password change | Restricted account flow only |
| Teacher public profile | R assigned teachers (proposed scope) | R own; U own description/photo | R/U for account support | — |
| User accounts and role-specific profiles | — other users | R minimal student identity in assigned classes (proposed) | C/R/U Student/Teacher; block/restore when feature enabled | — |
| SchoolClass / Subject | R own class and its subjects | R assigned contexts | C/R/U; deletion policy pending | — |
| TeacherAssignment | R own class contexts | R own assignments | C/R/U; removal policy pending | — |
| Assignment | R published/closed tasks in own class; archive per policy | C/R/U/D own teaching contexts | — | — |
| AssignmentAttachment | R accessible task files | C/R/U/D own task files | — | — |
| AssignmentNote | R accessible task notes | C/R own task notes; edits/deletion pending | — | — |
| AssignmentGroup / AssignmentGroupMember | C/R/U own group when student formation allowed; eligible classmates only | C/R/U groups of own tasks when permitted | — | — |
| Submission / SubmissionMember | C/R own or authorized group work | R own tasks; U correction permission | — | — |
| SubmissionVersion / SubmissionFile | C/R own or group versions; no overwrite | R own task versions; U review status | — | — |
| Grade | R own reviewed results only | C/R/U for members of own task submissions | — | — |
| GradeHistory | — direct history endpoint (proposed) | R own task grade history; system writes | — | — |
| Conversation / ConversationMember | R member chats; C permitted conversations | R member chats; C permitted conversations | Support chat only when enabled and member | — |
| Message / MessageAttachment | C/R member chats; U/D own messages | C/R member chats; U/D own messages | Same within authorized support chats only | — |
| Notification | R/U own read state | R/U own read state | R/U own; send approved admin notifications via service | — |
| CalendarEvent / Dashboard | R own scoped events and counts | R own scoped events and counts | R own administrative events and counts | — |
| PasswordResetRequest | C request; own status if endpoint approved | Same | R/U process requests | Restricted recovery flow |
| UserSession | Own login/logout via auth service | Same | Same; revoke target sessions through approved account actions | Restricted auth flow |
| AuditLog | — | — | R authorized administrative audit view (proposed); system writes only | — |
| TEST | — | — | — | — |

System-generated notifications, audit entries, session hashes and grade history must not be writable through generic client CRUD. Personal calendar CRUD, chat initiation rules, historical access after class transfer, archive visibility and administrative deletion/restoration require explicit approval; until then deny unspecified operations. Homeroom status is not a schema relation and grants no extra access.

## 3. Mandatory query scopes

| Entity | Required predicate (in addition to role) |
|---|---|
| User / profile | Own `User.id`, authorized administrative operation, or explicitly permitted minimal profile projection |
| TeacherAssignment | Teacher: `teacherId` equals actor's `TeacherProfile.id`; student: `classId` equals actor's current `StudentProfile.classId` |
| Assignment | Teacher: own `teacherAssignment.teacherId`; student: matching class and allowed publication state |
| Submission | Teacher: parent assignment belongs to own teaching context; student: active `SubmissionMember.studentId` equals own `public_id` |
| SubmissionVersion / SubmissionFile | Inherit authorized submission scope |
| Grade | Teacher: own task context and grade teacher identity; student: own `studentId`, authorized submission and reviewed version |
| AssignmentGroup | Parent task scope plus group membership for student reads; eligible class membership for formation |
| Message / MessageAttachment | Active `ConversationMember.userId` equals actor ID; message mutation additionally requires `senderId` equals actor ID |
| Notification / CalendarEvent | `userId` equals actor ID; derived events inherit task access |
| PasswordResetRequest | Admin processing or explicitly authorized own request |

Apply `deletedAt: null` to records and relevant authorization parents (including membership and teaching context). Do not use a deleted relationship to grant access. For deleted messages, a placeholder may be returned to authorized members without content or attachment access. Preserve history internally; historical exceptions need explicit policy.

Apply the same scopes to lists, detail endpoints, search, counts, pagination, exports, nested relations and downloads. Scope before counting or paginating. A student without an active class/profile and a teacher without an active profile must not receive class-scoped data.

## 4. NestJS / Prisma implementation examples

Examples are proposed patterns, not verified against existing service code. Resolve `actor` server-side; IDs below come from authenticated profiles.

```ts
// Student task list; actor has already passed authentication and role checks.
const tasks = await prisma.assignment.findMany({
  where: {
    deletedAt: null,
    status: { in: ['PUBLISHED', 'CLOSED'] },
    teacherAssignment: {
      deletedAt: null,
      classId: actor.classId, // require a non-null class ID first
      schoolClass: { deletedAt: null },
      subject: { deletedAt: null },
      teacher: { deletedAt: null, user: { deletedAt: null } },
    },
  },
  select: { id: true, title: true, deadline: true, status: true },
});
```

```ts
// Teacher update: ownership enforced in the mutation itself.
const result = await prisma.assignment.updateMany({
  where: {
    id: taskId,
    deletedAt: null,
    teacherAssignment: {
      teacherId: actor.teacherProfileId,
      deletedAt: null,
      schoolClass: { deletedAt: null },
      subject: { deletedAt: null },
      teacher: { deletedAt: null, user: { deletedAt: null } },
    },
  },
  data: { title: dto.title }, // allowlisted fields only
});
if (result.count !== 1) throw new NotFoundException();
```

Use authentication guards and role guards at controllers, with reusable object scopes in services/repositories. Use explicit DTO field allowlists and response projections. Never return `passwordHash`, `tokenHash`, raw tokens, or unrestricted nested `User` objects. For multi-record writes, validate ownership and invariants inside a transaction with appropriate concurrency protection. File download authorization must resolve the file's parent entity before issuing a short-lived URL or streaming private content.

### Review queue (BE-016 / BE-018)

Return only submissions of the authenticated teacher's active teaching contexts. Select the latest non-deleted version by descending `version`, then test its `status` for `PENDING` or `IN_REVIEW`. Do not filter by status before selecting the latest version. Count each submission once, including group submissions. Exclude deleted submissions/tasks and inactive authorization parents. Paginate and count the same scoped set. Set `REVIEWED` only after all required member grades are saved atomically; new versions start `PENDING`. `RETURNED` permits correction only according to `resubmissionAllowed` and approved deadline policy. This is a proposed service contract, not an assertion of implementation.

## 5. Error contract (proposed)

- 401: missing/invalid authentication.
- 403: authenticated but role or account state does not permit the operation.
- 404: object missing or outside actor scope, consistently to avoid existence disclosure.
- 409: conflicting state or duplicate submission; 422: semantic validation failure, subject to agreed API contract.

## 6. QA and acceptance

- [ ] Student A cannot read Student B's private submission, grade, notification or session by changing an ID.
- [ ] Student cannot access another class's task or attachment, or a draft task.
- [ ] Teacher cannot read/update/delete another teacher's task or grade its submissions, even in the same class.
- [ ] Group member can read shared work but not another member's private grade.
- [ ] Non-member cannot read a conversation, message or attachment; member cannot edit another sender's message.
- [ ] Deleted membership/context does not grant access; blocked/deleted accounts and revoked sessions are denied.
- [ ] Pending/first-login account cannot access normal business endpoints.
- [ ] Admin cannot bypass private academic/chat scopes; TESTER has no business-data bypass.
- [ ] Dashboard counts, pagination and search do not leak unauthorized records.
- [ ] Latest reviewed version hides an older pending version from the review queue; resubmission appears once.
- [ ] Responses and logs contain no password hashes or session secrets; client cannot mass-assign role/owner fields.
- [ ] Team Lead approves matrix and unresolved policy decisions; QA verifies implemented endpoints and PR is accepted.

Documentation completion is not implementation completion. BE-004 query restrictions require code review and passing authorization tests. Future endpoint checks remain acceptance criteria for their respective sprint tasks.
