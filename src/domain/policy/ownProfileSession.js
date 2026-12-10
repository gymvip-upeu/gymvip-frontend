export function mergeOwnProfile(session, token, profile) {
  if (!session || session.token !== token || !profile || session.user?.id && profile.id && session.user.id !== profile.id) return null;
  const user = { ...session.user };
  for (const key of ['firstName', 'lastName', 'phone', 'avatarUrl', 'updatedAt']) if (Object.hasOwn(profile, key)) user[key] = profile[key];
  return { ...session, user };
}

// Only the authenticated GET /auth/me response may hydrate operational scope.
// Profile form updates deliberately continue to use the visual-only merger above.
export function mergeAuthenticatedIdentity(session, token, profile) {
  if (!session?.user?.id || profile?.id !== session.user.id) return null;
  const merged = mergeOwnProfile(session, token, profile);
  if (!merged) return null;
  const user = merged.user;
  const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
  for (const key of ['organizationId', 'primaryBranchId']) {
    if (!Object.hasOwn(profile, key)) continue;
    const value = profile[key];
    if (value !== null && (typeof value !== 'string' || !uuid.test(value))) return null;
    if (key === 'organizationId' && user.organizationId !== value) user.organizationName = '';
    if (key === 'primaryBranchId') {
      if (user.primaryBranchId !== value) user.branchName = '';
      user.branchId = value;
    }
    user[key] = value;
  }
  return merged;
}
