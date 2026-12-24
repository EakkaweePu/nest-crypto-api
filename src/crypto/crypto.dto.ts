import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class EncryptRequestDto {
  @ApiProperty({ example: 'Hello', maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  payload: string;
}

export class DecryptRequestDto {
  @ApiProperty({ description: 'data1 from /get-encrypt-data' })
  @IsString()
  @IsNotEmpty()
  data1: string;

  @ApiProperty({ description: 'data2 from /get-encrypt-data' })
  @IsString()
  @IsNotEmpty()
  data2: string;
}

// The classes below only describe responses for Swagger.

export class EncryptDataDto {
  @ApiProperty({
    description: 'AES key encrypted with the RSA private key (base64)',
  })
  data1: string;

  @ApiProperty({ description: 'IV + auth tag + ciphertext (base64)' })
  data2: string;
}

export class DecryptDataDto {
  @ApiProperty({ example: 'Hello' })
  payload: string;
}

export class EncryptResponseDto {
  @ApiProperty({ example: true })
  successful: boolean;

  @ApiProperty({ example: '' })
  error_code: string;

  @ApiProperty({ type: EncryptDataDto, nullable: true })
  data: EncryptDataDto | null;
}

export class DecryptResponseDto {
  @ApiProperty({ example: true })
  successful: boolean;

  @ApiProperty({ example: '' })
  error_code: string;

  @ApiProperty({ type: DecryptDataDto, nullable: true })
  data: DecryptDataDto | null;
}

export class ErrorResponseDto {
  @ApiProperty({ example: false })
  successful: boolean;

  @ApiProperty({ example: 'VALIDATION_ERROR' })
  error_code: string;

  @ApiProperty({ type: Object, nullable: true, example: null })
  data: null;
}
