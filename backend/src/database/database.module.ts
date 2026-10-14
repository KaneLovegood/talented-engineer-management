import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Global()
@Module({
  imports: [
    ConfigModule,
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uri = configService.get<string>('MONGODB_URI');

        if (!uri) {
          throw new Error('MONGODB_URI must be configured.');
        }

        return {
          uri,
          dbName: configService.get<string>('MONGODB_DATABASE') || undefined,
          retryAttempts: 5,
          retryDelay: 1_000,
        };
      },
    }),
  ],
  // Nhiều service inject `Connection` trần thay vì `@InjectConnection()`.
  // Alias token class về default connection để Nest giải quyết được mà không
  // phải sửa hàng chục file theo cùng một mẫu.
  providers: [
    {
      provide: Connection,
      useExisting: getConnectionToken(),
    },
  ],
  exports: [Connection],
})
export class DatabaseModule {}
