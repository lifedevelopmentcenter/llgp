// ============================================================
// FIRESTORE COLLECTION NAMES & HELPERS
// ============================================================

export const COLLECTIONS = {
  USERS: "users",
  NATIONS: "nations",
  CITIES: "cities",
  HUBS: "hubs",
  LLGLI_MODULES: "llgliModules",
  LLGLI_SUBMISSIONS: "llgliSubmissions",
  MONTHLY_REPORTS: "monthlyReports",
  RESOURCES: "resources",
  ANNOUNCEMENTS: "announcements",
  TESTIMONIES: "testimonies",
  COMMENTS: "comments",
  GROUPS: "groups",
  GROUP_MEMBERS: "groupMembers",
  GROUP_POSTS: "groupPosts",
  // Phase 2
  POSTS: "posts",
  REACTIONS: "reactions",
  EVENTS: "events",
  CONVERSATIONS: "conversations",
  MESSAGES: "messages",
  NOTIFICATIONS: "notifications",
  REPORTS: "reports",
  // Phase 3 — Live, Spotlights, LLU
  LIVE_EVENTS: "liveEvents",
  SPOTLIGHTS: "spotlights",
  FOLLOWS: "follows",
  STORIES: "stories",
  POLLS: "polls",
  SHARES: "shares",
  INVITATIONS: "invitations",
  // LinkedIn-feel features
  RECOMMENDATIONS: "recommendations",
  ARTICLES: "articles",
  PROFILE_VIEWS: "profileViews",
  GLOBAL_OPERATIONS: "globalOperations",
  GLOBAL_OPERATION_DOCUMENTS: "globalOperationDocuments",
} as const;
