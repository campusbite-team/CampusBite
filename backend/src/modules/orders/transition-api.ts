import { applyDecorators, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
} from '@nestjs/swagger';
import { Order } from '../../models';
import { DELIVERY_STEPS, ETA_MINUTES, invalidOrderField } from './transitions';

export const OrderId = () =>
  Param(
    'orderId',
    new ParseUUIDPipe({
      exceptionFactory: () => invalidOrderField('orderId', 'Mã đơn phải là UUID.'),
    }),
  );

export const OrderDetail = () =>
  applyDecorators(
    ApiParam({ name: 'orderId', type: 'string', format: 'uuid' }),
    ApiOkResponse({ type: Order }),
    ApiBadRequestResponse({ description: 'VALIDATION_ERROR' }),
    ApiNotFoundResponse({ description: 'NOT_FOUND' }),
  );

export const OrderChange = () =>
  applyDecorators(
    OrderDetail(),
    ApiConflictResponse({
      description: 'INVALID_TRANSITION. Tải lại đơn để xem trạng thái hiện tại.',
      schema: {
        example: {
          code: 'INVALID_TRANSITION',
          message: 'Không thể chuyển trạng thái. Tải lại đơn.',
          currentStatus: 'PREPARING',
        },
      },
    }),
  );

export const ShopOrderChange = () =>
  applyDecorators(
    OrderChange(),
    ApiBody({
      schema: {
        oneOf: [
          {
            type: 'object',
            additionalProperties: false,
            required: ['status', 'etaMinutes'],
            properties: {
              status: { type: 'string', enum: ['PREPARING'] },
              etaMinutes: { type: 'integer', minimum: 1, enum: [...ETA_MINUTES] },
            },
          },
          {
            type: 'object',
            additionalProperties: false,
            required: ['status', 'reason'],
            properties: {
              status: { type: 'string', enum: ['REJECTED'] },
              reason: { type: 'string', minLength: 1, maxLength: 200 },
            },
          },
          {
            type: 'object',
            additionalProperties: false,
            required: ['status'],
            properties: { status: { type: 'string', enum: [...DELIVERY_STEPS] } },
          },
        ],
      },
      examples: {
        accept: { value: { status: 'PREPARING', etaMinutes: 20 } },
        reject: { value: { status: 'REJECTED', reason: 'Hết món' } },
        depart: { value: { status: 'DELIVERING' } },
        arrive: { value: { status: 'ARRIVED' } },
        complete: { value: { status: 'COMPLETED' } },
      },
    }),
  );
