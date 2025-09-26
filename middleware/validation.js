/**
 * Validation Middleware
 * Input validation using Joi schemas
 */

const Joi = require('joi');
const { formatErrorResponse } = require('../utils/helpers');

/**
 * Generic validation middleware factory
 * @param {Object} schema - Joi validation schema
 * @param {String} property - Request property to validate (body, params, query)
 */
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context.value
      }));

      return res.status(400).json(
        formatErrorResponse('Validation failed', errors)
      );
    }

    // Replace the request property with the validated and sanitized value
    req[property] = value;
    next();
  };
};

// User validation schemas
const registerSchema = Joi.object({
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(30)
    .required()
    .messages({
      'string.alphanum': 'Username can only contain letters and numbers',
      'string.min': 'Username must be at least 3 characters long',
      'string.max': 'Username cannot exceed 30 characters',
      'any.required': 'Username is required'
    }),
  email: Joi.string()
    .email()
    .lowercase()
    .required()
    .messages({
      'string.email': 'Please enter a valid email address',
      'any.required': 'Email is required'
    }),
  phone: Joi.string()
    .pattern(/^\+?[\d\s-()]+$/)
    .min(10)
    .max(20)
    .optional()
    .messages({
      'string.pattern.base': 'Please enter a valid phone number'
    }),
  password: Joi.string()
    .min(6)
    .max(100)
    .required()
    .messages({
      'string.min': 'Password must be at least 6 characters long',
      'string.max': 'Password cannot exceed 100 characters',
      'any.required': 'Password is required'
    }),
  bio: Joi.string()
    .max(160)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Bio cannot exceed 160 characters'
    })
});

const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .lowercase()
    .required()
    .messages({
      'string.email': 'Please enter a valid email address',
      'any.required': 'Email is required'
    }),
  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Password is required'
    })
});

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string()
    .required()
    .messages({
      'any.required': 'Refresh token is required'
    })
});

const updateProfileSchema = Joi.object({
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(30)
    .optional()
    .messages({
      'string.alphanum': 'Username can only contain letters and numbers',
      'string.min': 'Username must be at least 3 characters long',
      'string.max': 'Username cannot exceed 30 characters'
    }),
  phone: Joi.string()
    .pattern(/^\+?[\d\s-()]+$/)
    .min(10)
    .max(20)
    .optional()
    .allow('')
    .messages({
      'string.pattern.base': 'Please enter a valid phone number'
    }),
  bio: Joi.string()
    .max(160)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Bio cannot exceed 160 characters'
    })
});

// Chat validation schemas
const createChatSchema = Joi.object({
  name: Joi.string()
    .max(50)
    .optional()
    .when('type', {
      is: 'group',
      then: Joi.required(),
      otherwise: Joi.optional()
    })
    .messages({
      'string.max': 'Chat name cannot exceed 50 characters',
      'any.required': 'Group chat name is required'
    }),
  description: Joi.string()
    .max(200)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Chat description cannot exceed 200 characters'
    }),
  type: Joi.string()
    .valid('private', 'group')
    .default('private')
    .messages({
      'any.only': 'Chat type must be either private or group'
    }),
  participants: Joi.array()
    .items(Joi.string().hex().length(24))
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one participant is required',
      'any.required': 'Participants are required',
      'string.hex': 'Invalid participant ID format'
    })
});

const updateChatSchema = Joi.object({
  name: Joi.string()
    .max(50)
    .optional()
    .messages({
      'string.max': 'Chat name cannot exceed 50 characters'
    }),
  description: Joi.string()
    .max(200)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Chat description cannot exceed 200 characters'
    })
});

// Message validation schemas
const sendMessageSchema = Joi.object({
  chatId: Joi.string()
    .hex()
    .length(24)
    .required()
    .messages({
      'string.hex': 'Invalid chat ID format',
      'any.required': 'Chat ID is required'
    }),
  content: Joi.string()
    .max(1000)
    .required()
    .messages({
      'string.max': 'Message cannot exceed 1000 characters',
      'any.required': 'Message content is required'
    }),
  type: Joi.string()
    .valid('text', 'image', 'file', 'audio', 'video')
    .default('text')
    .messages({
      'any.only': 'Invalid message type'
    }),
  replyTo: Joi.string()
    .hex()
    .length(24)
    .optional()
    .messages({
      'string.hex': 'Invalid reply message ID format'
    })
});

// Parameter validation schemas
const mongoIdSchema = Joi.object({
  id: Joi.string()
    .hex()
    .length(24)
    .required()
    .messages({
      'string.hex': 'Invalid ID format',
      'any.required': 'ID is required'
    })
});

const chatIdSchema = Joi.object({
  chatId: Joi.string()
    .hex()
    .length(24)
    .required()
    .messages({
      'string.hex': 'Invalid chat ID format',
      'any.required': 'Chat ID is required'
    })
});

const messageIdSchema = Joi.object({
  messageId: Joi.string()
    .hex()
    .length(24)
    .required()
    .messages({
      'string.hex': 'Invalid message ID format',
      'any.required': 'Message ID is required'
    })
});

// Query validation schemas
const paginationSchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({
      'number.min': 'Page must be at least 1'
    }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages({
      'number.min': 'Limit must be at least 1',
      'number.max': 'Limit cannot exceed 100'
    })
});

// Validation middleware exports
module.exports = {
  validate,
  
  // Auth validations
  validateRegister: validate(registerSchema),
  validateLogin: validate(loginSchema),
  validateRefreshToken: validate(refreshTokenSchema),
  validateUpdateProfile: validate(updateProfileSchema),
  
  // Chat validations
  validateCreateChat: validate(createChatSchema),
  validateUpdateChat: validate(updateChatSchema),
  
  // Message validations
  validateSendMessage: validate(sendMessageSchema),
  
  // Parameter validations
  validateMongoId: validate(mongoIdSchema, 'params'),
  validateChatId: validate(chatIdSchema, 'params'),
  validateMessageId: validate(messageIdSchema, 'params'),
  
  // Query validations
  validatePagination: validate(paginationSchema, 'query')
};