import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { PasswordService } from './password.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController],
  providers: [UsersService, PasswordService],
  exports: [UsersService, PasswordService],
})
export class UsersModule {}
