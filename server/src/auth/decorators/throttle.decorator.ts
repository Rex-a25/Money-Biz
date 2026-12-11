export interface ThrottlerMethodOrControllerOptions {
  limit?: number;
  ttl?: number;
  blockDuration?: number;
}

export type ThrottlerOptions = Record<
  string,
  ThrottlerMethodOrControllerOptions
>;

/**
 * Custom decorator applying rate-limiting metadata read by ThrottlerGuard.
 * Uses native Reflect metadata directly to ensure 100% ESM compatibility with NestJS 12.
 */
export const Throttle = (options: ThrottlerOptions) => {
  return (
    target: any,
    _propertyKey?: string | symbol,
    descriptor?: TypedPropertyDescriptor<any>,
  ) => {
    const targetObj = descriptor ? descriptor.value : target;
    for (const name in options) {
      if (options[name]?.ttl !== undefined) {
        Reflect.defineMetadata(
          'THROTTLER:TTL' + name,
          options[name].ttl,
          targetObj,
        );
      }
      if (options[name]?.limit !== undefined) {
        Reflect.defineMetadata(
          'THROTTLER:LIMIT' + name,
          options[name].limit,
          targetObj,
        );
      }
    }
    return descriptor ? descriptor : target;
  };
};
