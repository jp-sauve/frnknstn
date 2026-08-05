export type RuntimeLifecycleState =
  | 'created'
  | 'resolving'
  | 'initializing'
  | 'ready'
  | 'error'
  | 'disposing'
  | 'disposed';
