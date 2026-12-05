import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useLayoutEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import EnterpriseBranchWorkspace from './EnterpriseBranchWorkspace.jsx';


function RequestBoundary({ scope, children }) {
  const { setOperationalRequestScope } = useApplicationServices().session;

  const { token } = useAuth();
  useLayoutEffect(() => setOperationalRequestScope(token, scope), [token, scope.organizationId, scope.branchId]);
  return children;
}

// Mount child effects only after an authorized enterprise/branch has been chosen.
// A changed selection remounts the page and invalidates pending old responses.
export default function EnterpriseOperationalWorkspace({ scope, onNavigate, children, allowAll = false }) {
  const { token } = useAuth();
  return <EnterpriseBranchWorkspace key={token + ':' + (scope.organizationId || '')} scope={scope} onNavigate={onNavigate} allowAll={allowAll}>
    {selected => <RequestBoundary scope={selected}>{children}</RequestBoundary>}
  </EnterpriseBranchWorkspace>;
}
