import { admin } from './admin';
import { app } from './app';
import { auth } from './auth';
import { chatlib } from './chatlib';
import { closedate } from './closedate';
import { common } from './common';
import { discover } from './discover';
import { employer } from './employer';
import { interests } from './interests';
import { feedback } from './feedback';
import { fields } from './fields';
import { guest } from './guest';
import { hvac } from './hvac';
import { messages } from './messages';
import { modals } from './modals';
import { positions } from './positions';
import { profile } from './profile';
import { reasons } from './reasons';
import { safety } from './safety';
import { timers } from './timers';
import { trades } from './trades';
import { tour } from './tour';
import { ui } from './ui';
import { verification } from './verification';

export const en = {
  ...common.en,
  ...auth.en,
  ...timers.en,
  ...closedate.en,
  ...chatlib.en,
  ...reasons.en,
  ...hvac.en,
  ...discover.en,
  ...interests.en,
  ...messages.en,
  ...modals.en,
  ...app.en,
  ...guest.en,
  ...profile.en,
  ...positions.en,
  ...fields.en,
  ...tour.en,
  ...ui.en,
  ...trades.en,
  ...safety.en,
  ...feedback.en,
  ...employer.en,
  ...verification.en,
  ...admin.en,
};
export const es: Record<keyof typeof en, string> = {
  ...common.es,
  ...auth.es,
  ...timers.es,
  ...closedate.es,
  ...chatlib.es,
  ...reasons.es,
  ...hvac.es,
  ...discover.es,
  ...interests.es,
  ...messages.es,
  ...modals.es,
  ...app.es,
  ...guest.es,
  ...profile.es,
  ...positions.es,
  ...fields.es,
  ...tour.es,
  ...ui.es,
  ...trades.es,
  ...safety.es,
  ...feedback.es,
  ...employer.es,
  ...verification.es,
  ...admin.es,
};
