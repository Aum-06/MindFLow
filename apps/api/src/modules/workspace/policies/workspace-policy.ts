export function permitsWorkspaceAction(role: string, action: string): boolean {
  if (!["Owner", "Admin", "Member", "Viewer"].includes(role)) return false;
  if (action === "read") return true;
  return action === "editSettings" && role === "Owner";
}
