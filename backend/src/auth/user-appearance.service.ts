import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { DEFAULT_APPEARANCE_THEME } from '../system-config/appearance-theme.defaults';
import {
  APPEARANCE_THEME_KEYS,
  COMPONENT_COLOR_SOURCES,
  isValidAppearanceTheme,
} from '../system-config/appearance-theme.validator';
import { SystemConfigEntity } from '../system-config/schemas/system-config.schema';
import { type AuthUserDocument, AuthUserEntity } from './schemas/auth-user.schema';

export type UserAppearance = Record<string, string | number>;

export interface UserAppearanceResponse {
  appearance: UserAppearance | null;
}

/**
 * Personal appearance preferences. Every method is scoped to the caller's own
 * user id, so one account can never read or change another account's theme.
 */
@Injectable()
export class UserAppearanceService {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @Optional()
    @InjectModel(SystemConfigEntity.name)
    private readonly configModel?: Model<SystemConfigEntity>,
  ) {}

  async getAppearance(userId: string): Promise<UserAppearanceResponse> {
    const user = await this.authUserModel
      .findById(userId)
      .select('appearance')
      .lean<{ appearance?: unknown }>()
      .exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    // Ignore stale/invalid stored values so the client falls back to the system theme.
    return { appearance: isValidAppearanceTheme(user.appearance) ? user.appearance : null };
  }

  async updateAppearance(
    userId: string,
    appearance: UserAppearance,
  ): Promise<UserAppearanceResponse> {
    const normalized = Object.fromEntries(
      Object.entries(appearance).map(([key, value]) => [
        key,
        typeof value === 'string' && value.startsWith('#') ? value.toUpperCase() : value,
      ]),
    );
    const result = await this.authUserModel
      .updateOne({ _id: userId }, { $set: { appearance: normalized } })
      .exec();
    if (result.matchedCount === 0) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    return { appearance: normalized };
  }

  async resetAppearance(userId: string): Promise<UserAppearanceResponse> {
    const result = await this.authUserModel
      .updateOne({ _id: userId }, { $set: { appearance: null } })
      .exec();
    if (result.matchedCount === 0) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    return { appearance: null };
  }

  async patchAppearance(userId: string, patch: UserAppearance): Promise<UserAppearanceResponse> {
    if (
      !isValidAppearanceTheme({ ...DEFAULT_APPEARANCE_THEME, ...patch }) ||
      Object.keys(patch).length === 0 ||
      Object.keys(patch).some((key) => !APPEARANCE_THEME_KEYS.has(key))
    ) {
      throw new BadRequestException('Invalid appearance patch.');
    }
    const config = await this.configModel?.findOne().select('appearance').lean().exec();
    const fallback = isValidAppearanceTheme(config?.appearance)
      ? config.appearance
      : DEFAULT_APPEARANCE_THEME;
    const normalizedPatch = Object.fromEntries(
      Object.entries(patch).map(([key, value]) => [
        key,
        typeof value === 'string' && value.startsWith('#') ? value.toUpperCase() : value,
      ]),
    );
    // Merge on MongoDB, rather than replacing a snapshot read before another tab's write.
    const base = { $mergeObjects: [{ $literal: fallback }, { $ifNull: ['$appearance', {}] }] };
    const componentDefaults = Object.fromEntries(
      Object.entries(COMPONENT_COLOR_SOURCES).map(([key, source]) => [
        key,
        {
          $ifNull: [
            `$appearance.${key}`,
            {
              $ifNull: [
                `$appearance.${source}`,
                (fallback as UserAppearance)[key] ?? fallback[source as keyof typeof fallback],
              ],
            },
          ],
        },
      ]),
    );
    const user = await this.authUserModel
      .findOneAndUpdate(
        { _id: userId },
        [
          {
            $set: {
              appearance: {
                $mergeObjects: [base, componentDefaults, { $literal: normalizedPatch }],
              },
            },
          },
        ],
        { new: true, updatePipeline: true },
      )
      .lean<{ appearance: UserAppearance }>()
      .exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    return { appearance: user.appearance };
  }
}
