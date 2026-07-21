import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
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
})
export class DatabaseModule {}
