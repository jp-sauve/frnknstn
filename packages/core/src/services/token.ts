export interface ServiceToken<T> {
  readonly id: string;
  readonly _type?: T;
}

export function createServiceToken<T>(id: string): ServiceToken<T> {
  return { id };
}
