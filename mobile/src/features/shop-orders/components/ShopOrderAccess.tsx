import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useId, type ReactNode } from 'react';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { StateView } from '../../../shared/ui/StateView';
import { getOrderAccount, type ShopOrderAccount } from '../api/orders';

const Scope = createContext<string | null>(null);

export function ShopOrderScope({ children }: { children: ReactNode }) {
  const scope = useId();
  return <Scope.Provider value={scope}>{children}</Scope.Provider>;
}

export function useShopOrderScope() {
  const scope = useContext(Scope);
  if (scope === null) {
    throw new Error('useShopOrderScope requires a shop navigation scope');
  }
  return scope;
}

export function ShopOrderAccess({
  children,
}: {
  children: (account: ShopOrderAccount) => ReactNode;
}) {
  const scope = useContext(Scope);
  if (scope === null) throw new Error('ShopOrderAccess requires a shop navigation scope');
  return <OrderAccount scope={scope}>{children}</OrderAccount>;
}

function OrderAccount({
  scope,
  children,
}: {
  scope: string;
  children: (account: ShopOrderAccount) => ReactNode;
}) {
  const query = useQuery({
    queryKey: ['shop-order-account', scope],
    queryFn: ({ signal }) => getOrderAccount(signal),
    gcTime: 0,
    refetchOnWindowFocus: 'always',
  });
  const state = screenState(query);
  const authFailure = query.error ? classifyError(query.error) : undefined;

  async function retry() {
    if (await recheckNetwork()) await query.refetch();
  }

  if (authFailure?.kind === 'auth') return <StateView state="failure" failure={authFailure} />;
  if (state.kind === 'loading')
    return <StateView state="loading" label="Đang tải phiên của quán" />;
  if (state.kind === 'failure') {
    return (
      <StateView
        state="failure"
        failure={state.failure}
        onRetry={() => void retry()}
        retrying={query.isRefetching}
      />
    );
  }
  if (state.data.role !== 'SHOP') {
    return <StateView state="failure" failure={{ kind: 'auth', status: 403 }} />;
  }
  return children({ scope, userId: state.data.id, shopId: state.data.shopId });
}
