"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ApiParams } from "@/lib/services/api/types";
import type {
  ApiError,
  ApiFailure,
  ApiListResponse,
  ApiResponse,
  Pagination,
} from "@/lib/services/response/types";

// State for the calls made through the api client (`lib/services/api/api.service.ts`), so a
// context, component or page never writes its own loading and error state.
//
//   useApi          one call (sign in, sign out, load the current user)
//   useApiResource  a list with its filters and page, plus named actions (create, update, assign...),
//                   each action with its own state
//
// Neither hook throws: `run` always gives back the standard response, and `status` tells the story.

export type ApiStatus = "idle" | "pending" | "success" | "failed";

type Call = {
  status: ApiStatus;
  data: unknown; // data of the last success; kept while the next call is pending or after it fails
  error: ApiError | null; // error of the last call, cleared when a call starts
  message: string | null; // the server's message of the last answer, safe to show
  pagination: Pagination | null;
};

const IDLE: Call = {
  status: "idle",
  data: null,
  error: null,
  message: null,
  pagination: null,
};

// What a caller sees for one call: the state plus shortcuts.
export type CallView<T> = {
  status: ApiStatus;
  data: T | null;
  error: ApiError | null;
  message: string | null;
  pagination: Pagination | null;
  isIdle: boolean;
  isPending: boolean;
  isSuccess: boolean;
  isFailed: boolean;
};

const view = <T>(call: Call = IDLE): CallView<T> => ({
  ...call,
  data: call.data as T | null,
  isIdle: call.status === "idle",
  isPending: call.status === "pending",
  isSuccess: call.status === "success",
  isFailed: call.status === "failed",
});

// Keeps the newest value in a ref, so `run` can stay the same function between renders.
const useLatest = <T>(value: T) => {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
};

// The engine: the state of any number of named calls. Per name, only the newest call counts
// (an older, slower answer is dropped) and a call still open when the component goes away is aborted.
const useCalls = () => {
  const [calls, setCalls] = useState<Record<string, Call>>({});
  const newest = useRef<Record<string, number>>({});
  const controllers = useRef<Record<string, AbortController>>({});

  useEffect(() => {
    const open = controllers.current;
    return () => Object.values(open).forEach((c) => c.abort());
  }, []);

  const run = useCallback(
    async <R extends ApiResponse<unknown>>(
      name: string,
      fn: (signal: AbortSignal) => Promise<R>,
    ): Promise<R> => {
      controllers.current[name]?.abort();
      const controller = new AbortController();
      controllers.current[name] = controller;
      const id = (newest.current[name] = (newest.current[name] ?? 0) + 1);

      setCalls((all) => ({
        ...all,
        [name]: { ...(all[name] ?? IDLE), status: "pending", error: null },
      }));
      const res = await fn(controller.signal);

      if (id === newest.current[name] && !controller.signal.aborted) {
        setCalls((all) => ({
          ...all,
          [name]: res.success
            ? {
                status: "success",
                data: res.data,
                error: null,
                message: res.message,
                pagination: res.pagination,
              }
            : {
                ...(all[name] ?? IDLE),
                status: "failed",
                error: res.error,
                message: res.message,
                pagination: null,
              },
        }));
      }
      return res;
    },
    [],
  );

  const reset = useCallback((name: string) => {
    controllers.current[name]?.abort();
    newest.current[name] = (newest.current[name] ?? 0) + 1;
    setCalls((all) => ({ ...all, [name]: IDLE }));
  }, []);

  return { calls, run, reset };
};

// ---- One call -------------------------------------------------------------------------------------

type ApiFn<I, T> = (input: I, signal: AbortSignal) => Promise<ApiResponse<T>>;

type UseApiOptions<I> = {
  immediate?: boolean; // run once when the component mounts, with `input`
  input?: I;
};

const SINGLE = "call";

// One call and its state.
//
//   const login = useApi((body: LoginBody, signal) => api.post<UserView>("/api/platform/auth/login", body, { signal }));
//   const res = await login.run({ email, password });
//   login.isPending, login.error?.details (field errors), login.data
//
//   const me = useApi((_: void, signal) => api.get<UserView>("/api/platform/auth/me", { signal }), { immediate: true });
export const useApi = <I = void, T = unknown>(
  fn: ApiFn<I, T>,
  { immediate = false, input }: UseApiOptions<I> = {},
) => {
  const { calls, run: runCall, reset } = useCalls();
  const fnRef = useLatest(fn);

  const run = useCallback(
    (value: I) => runCall(SINGLE, (signal) => fnRef.current(value, signal)),
    [runCall, fnRef],
  );
  const clear = useCallback(() => reset(SINGLE), [reset]);

  useEffect(() => {
    if (immediate) void run(input as I);
  }, [immediate, input, run]);

  return {
    ...view<T>(
      calls[SINGLE] ?? (immediate ? { ...IDLE, status: "pending" } : IDLE),
    ),
    run,
    reset: clear,
  };
};

// ---- A list with filters, and its actions ---------------------------------------------------------

export type ListFilters = ApiParams & { page?: number; pageSize?: number };

type AnyAction = (
  input: never,
  signal: AbortSignal,
) => Promise<ApiResponse<unknown>>;
type DataOf<F extends AnyAction> =
  Awaited<ReturnType<F>> extends ApiResponse<infer D> ? D : never;

// One action: its own state, and `run` with the input its function takes.
export type ActionView<F extends AnyAction> = CallView<DataOf<F>> & {
  run: (input: Parameters<F>[0]) => Promise<Awaited<ReturnType<F>>>;
  reset: () => void;
};

type ResourceOptions<
  T,
  F extends ListFilters,
  A extends Record<string, AnyAction>,
> = {
  list: (
    filters: F,
    signal: AbortSignal,
  ) => Promise<ApiListResponse<T> | ApiFailure>;
  filters: F; // the starting filters, for example { page: 1, pageSize: 20, status: "" }
  actions?: A; // named writes: create, update, assign, ...
  immediate?: boolean; // load on mount (default true)
  refreshAfterAction?: boolean; // reload the list after an action succeeds (default true)
};

const LIST = "list";
const PAGING: (keyof ListFilters)[] = ["page", "pageSize"];

// A list and everything around it: its status, its filters and page, and one state per action.
//
//   const tenants = useApiResource({
//     filters: { page: 1, pageSize: 20, status: "", search: "" },
//     list: (filters, signal) => api.list<Tenant>("/api/platform/tenants", { params: filters, signal }),
//     actions: {
//       create: (body: NewTenant, signal) => api.post<Tenant>("/api/platform/tenants", body, { signal, idempotent: true }),
//       update: (input: { id: string; body: Patch }, signal) => api.patch<Tenant>(`/api/platform/tenants/${input.id}`, input.body, { signal }),
//     },
//   });
//
//   tenants.items, tenants.pagination, tenants.isLoading, tenants.isEmpty, tenants.error
//   tenants.setFilters({ status: "active" })   // merges, goes back to page 1, reloads
//   tenants.setPage(3); tenants.resetFilters(); tenants.refresh();
//   await tenants.actions.create.run(body);    // tenants.actions.create.isPending, .error?.details, .message
export const useApiResource = <
  T,
  F extends ListFilters,
  A extends Record<string, AnyAction> = Record<never, AnyAction>,
>({
  list,
  filters: initial,
  actions,
  immediate = true,
  refreshAfterAction = true,
}: ResourceOptions<T, F, A>) => {
  const { calls, run: runCall, reset } = useCalls();
  const [filters, setFilterState] = useState<F>(initial);
  const [start] = useState(initial); // the filters to go back to
  const listRef = useLatest(list);
  const actionsRef = useLatest(actions);
  const filtersRef = useLatest(filters);

  const load = useCallback(
    (value: F) => runCall(LIST, (signal) => listRef.current(value, signal)),
    [runCall, listRef],
  );

  useEffect(() => {
    if (immediate) void load(filters);
  }, [filters, immediate, load]);

  const setFilters = useCallback((patch: Partial<F>) => {
    // A new filter starts again from the first page, unless the patch names the page itself.
    setFilterState((prev) => ({
      ...prev,
      ...(PAGING.some((k) => k in patch) ? {} : { page: 1 }),
      ...patch,
    }));
  }, []);
  const setPage = useCallback(
    (page: number) => setFilters({ page } as Partial<F>),
    [setFilters],
  );
  const resetFilters = useCallback(() => setFilterState(start), [start]);
  const refresh = useCallback(
    () => load(filtersRef.current),
    [load, filtersRef],
  );

  // One stable function runs any action by name; the wrappers below only fix the name.
  const runAction = useCallback(
    async (name: string, input: never) => {
      const res = await runCall(`action:${name}`, (signal) =>
        (actionsRef.current as Record<string, AnyAction>)[name](input, signal),
      );
      if (res.success && refreshAfterAction) void load(filtersRef.current);
      return res;
    },
    [runCall, load, refreshAfterAction, actionsRef, filtersRef],
  );

  const listCall = view<T[]>(
    calls[LIST] ?? (immediate ? { ...IDLE, status: "pending" } : IDLE),
  );
  const items = listCall.data ?? [];

  const isFiltered = useMemo(() => {
    const strip = (f: ListFilters) =>
      JSON.stringify(
        Object.entries(f)
          .filter(([k]) => !PAGING.includes(k))
          .sort(),
      );
    return strip(filters) !== strip(start);
  }, [filters, start]);

  // Rebuilt on each render: call `actions.create.run(...)` directly rather than listing it as a dependency.
  const builtActions = Object.fromEntries(
    Object.keys(actions ?? {}).map((name) => [
      name,
      {
        ...view(calls[`action:${name}`]),
        // runAction reads refs only when it is called (from an event), not while rendering.
        // eslint-disable-next-line react-hooks/refs
        run: (input: never) => runAction(name, input),
        reset: () => reset(`action:${name}`),
      },
    ]),
  ) as { [K in keyof A]: ActionView<A[K]> };

  return {
    items,
    pagination: listCall.pagination,
    status: listCall.status,
    isLoading: listCall.isPending,
    isFailed: listCall.isFailed,
    isEmpty: listCall.isSuccess && items.length === 0,
    error: listCall.error,
    message: listCall.message,
    filters,
    isFiltered,
    setFilters,
    setPage,
    resetFilters,
    refresh,
    actions: builtActions,
  };
};

// The text of a list's search box. The server is asked 300 ms after the last key, not on every key.
//
//   const search = useListSearch(list);
//   <SearchInput value={search.text} onChange={(e) => search.setText(e.target.value)} />
//   search.clear()  // empties the box and resets every filter
export const useListSearch = (
  list: {
    filters: { search: string };
    setFilters: (patch: { search: string }) => void;
    resetFilters: () => void;
  },
  delay = 300,
) => {
  const [text, setText] = useState(list.filters.search);
  const { setFilters } = list;
  useEffect(() => {
    if (text.trim() === list.filters.search) return;
    const timer = setTimeout(() => setFilters({ search: text.trim() }), delay);
    return () => clearTimeout(timer);
  }, [text, list.filters.search, setFilters, delay]);
  const clear = () => {
    setText("");
    list.resetFilters();
  };
  return { text, setText, clear };
};
