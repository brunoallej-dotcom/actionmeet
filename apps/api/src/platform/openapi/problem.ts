import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class Problem {
  @ApiProperty({ type: String, format: 'uri-reference', enum: ['about:blank'] })
  type!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: Number, minimum: 400, maximum: 599 })
  status!: number;

  @ApiPropertyOptional({ type: String })
  detail?: string;

  @ApiProperty({ type: String })
  instance!: string;

  @ApiProperty({ type: String })
  requestId!: string;
}
