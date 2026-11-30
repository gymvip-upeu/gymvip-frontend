export function mergeOwnProfile(session, token, profile) {
  if (!session || session.token !== token || !profile || session.user?.id && profile.id && session.user.id !== profile.id) return null;
  const user = { ...session.user };
  for (const key of ['firstName', 'lastName', 'phone', 'avatarUrl', 'updatedAt']) if (Object.hasOwn(profile, key)) user[key] = profile[key];
  return { ...session, user };
}
