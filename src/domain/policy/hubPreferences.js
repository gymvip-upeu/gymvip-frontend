export function sanitizeHubPreferences(value, allowedIds) {
  const allowed=new Set(allowedIds);
  const list=(items,max)=>Array.isArray(items)?[...new Set(items.filter(id=>typeof id==='string'&&allowed.has(id)))].slice(0,max):[];
  return { enabled:value?.enabled!==false, favorites:list(value?.favorites,8), recent:list(value?.recent,6) };
}
