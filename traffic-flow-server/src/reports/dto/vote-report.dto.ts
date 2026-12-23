import { Type } from 'class-transformer';
import { IsIn } from 'class-validator';

export class VoteReportDto {
  @Type(() => Number)
  @IsIn([1, -1], { message: 'Vote direction must be 1 or -1.' })
  direction: 1 | -1;
}
