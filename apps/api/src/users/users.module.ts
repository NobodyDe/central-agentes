import { Module } from "@nestjs/common";
import { CurrentUserService } from "./current-user.service.js";
import { UsersRepository } from "./users.repository.js";

@Module({
  providers: [CurrentUserService, UsersRepository],
  exports: [CurrentUserService],
})
export class UsersModule {}
