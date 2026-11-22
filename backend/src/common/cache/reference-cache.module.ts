import { Global, Module } from '@nestjs/common';

import { ReferenceCacheService } from './reference-cache.service';

@Global()
@Module({
  exports: [ReferenceCacheService],
  providers: [ReferenceCacheService],
})
export class ReferenceCacheModule {}
