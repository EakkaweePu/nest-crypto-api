import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  DecryptRequestDto,
  DecryptResponseDto,
  EncryptRequestDto,
  EncryptResponseDto,
  ErrorResponseDto,
} from './crypto.dto.js';
import { CryptoService } from './crypto.service.js';

@Controller()
export class CryptoController {
  constructor(private readonly cryptoService: CryptoService) {}

  @Post('get-encrypt-data')
  @HttpCode(200) // POST returns 201 by default
  @ApiOkResponse({ type: EncryptResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  encrypt(@Body() body: EncryptRequestDto): EncryptResponseDto {
    const data = this.cryptoService.encrypt(body.payload);
    return { successful: true, error_code: '', data };
  }

  @Post('get-decrypt-data')
  @HttpCode(200)
  @ApiOkResponse({ type: DecryptResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  decrypt(@Body() body: DecryptRequestDto): DecryptResponseDto {
    const data = this.cryptoService.decrypt(body.data1, body.data2);
    return { successful: true, error_code: '', data };
  }
}
