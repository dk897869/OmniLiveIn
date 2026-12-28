import { Router } from 'express';
import { User } from '../models/User.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { avatarUpload } from '../middlewares/upload.js';
import { updateProfileSchema } from '../validators/user.validator.js';
import { sanitizeUser } from '../services/auth.service.js';
import { getTrialStatus } from '../services/subscription.service.js';
import { isAdult } from '../utils/age.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const entitlements = await getTrialStatus(user._id);
    sendSuccess(res, { user: sanitizeUser(user), entitlements });
  })
);

router.patch(
  '/',
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const body = req.body;
    if (body.username && body.username !== user.username) {
      const taken = await User.exists({ username: body.username, _id: { $ne: user._id } });
      if (taken) throw new AppError('Username is already taken', 409, 'USERNAME_TAKEN');
      user.username = body.username;
    }

    if (body.dateOfBirth) {
      const dob = new Date(body.dateOfBirth);
      if (!isAdult(dob, 18)) {
        throw new AppError('OmniLiveIn is restricted to adults aged 18+', 403, 'AGE_RESTRICTED');
      }
      user.dateOfBirth = dob;
    }

    if (body.ageConfirmed === true) {
      user.ageConfirmed = true;
      user.ageConfirmedAt = user.ageConfirmedAt ?? new Date();
    }
    if (body.guidelinesAccepted === true) {
      user.guidelinesAccepted = true;
      user.guidelinesAcceptedAt = user.guidelinesAcceptedAt ?? new Date();
    }

    if (body.fullName !== undefined) user.fullName = body.fullName;
    if (body.bio !== undefined) user.bio = body.bio;
    if (body.gender !== undefined) user.gender = body.gender;
    if (body.country !== undefined) user.country = body.country;
    if (body.language !== undefined) user.language = body.language;
    if (body.preferredMode !== undefined) user.preferredMode = body.preferredMode;
    if (body.preferredGender !== undefined) user.preferredGender = body.preferredGender;
    if (body.notificationsEnabled !== undefined) {
      user.notificationsEnabled = body.notificationsEnabled;
    }
    if (body.privacySettings) {
      user.privacySettings = {
        ...user.privacySettings,
        ...body.privacySettings,
      };
    }

    if (user.dateOfBirth && user.ageConfirmed && user.guidelinesAccepted) {
      user.isProfileComplete = true;
    }

    await user.save();
    const entitlements = await getTrialStatus(user._id);
    sendSuccess(res, { user: sanitizeUser(user), entitlements }, 'Profile updated');
  })
);

router.post(
  '/avatar',
  avatarUpload.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('Please upload an image file (JPEG, PNG, or WebP)', 400, 'FILE_REQUIRED');
    }
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user!.id,
      { $set: { avatarUrl } },
      { new: true }
    );
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    sendSuccess(res, { avatarUrl, user: sanitizeUser(user) }, 'Profile photo updated');
  })
);

export default router;
