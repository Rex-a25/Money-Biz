import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export function IsMaxUtf8Bytes(
  maxBytes: number,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isMaxUtf8Bytes',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [maxBytes],
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return true;
          const [max] = args.constraints;
          return Buffer.byteLength(value, 'utf8') <= max;
        },
        defaultMessage(args: ValidationArguments) {
          const [max] = args.constraints;
          return `${args.property} must not exceed ${max} UTF-8 bytes`;
        },
      },
    });
  };
}
