const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
export function filterSupportTickets(tickets, search = '', status = '') {
 const needle = normalize(search.trim());
 return (Array.isArray(tickets) ? tickets : []).filter(ticket => (!status || ticket.status === status) && (!needle || normalize([ticket.subject, ticket.organizationName, ticket.reporterName, ticket.reporterEmail].filter(Boolean).join(' ')).includes(needle)))
 .sort((a,b) => (Date.parse(b.updatedAt || b.createdAt) || 0) - (Date.parse(a.updatedAt || a.createdAt) || 0));
}
