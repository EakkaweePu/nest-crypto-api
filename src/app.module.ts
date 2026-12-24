import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CryptoModule } from './crypto/crypto.module.js';

@Module({
  // forRoot() loads .env from the current folder; isGlobal makes ConfigService injectable everywhere.
  imports: [ConfigModule.forRoot({ isGlobal: true }), CryptoModule],
})
export class AppModule {}
