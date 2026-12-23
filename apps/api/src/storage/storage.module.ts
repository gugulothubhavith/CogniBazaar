import { Global, Module } from "@nestjs/common";
import { StorageService } from "./storage.service";

/** Global: uploads, documents and any future media writer all need it. */
@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
