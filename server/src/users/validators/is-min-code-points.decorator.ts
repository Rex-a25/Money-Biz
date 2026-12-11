import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export function IsMinCodePoints(
  minCodePoints: number,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isMinCodePoints',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [minCodePoints],
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          const [min] = args.constraints;
          return Array.from(value).length >= min;
        },
        defaultMessage(args: ValidationArguments) {
          const [min] = args.constraints;
          return `${args.property} must contain at least ${min} Unicode code points`;
        },
      },
    });
  };
}
