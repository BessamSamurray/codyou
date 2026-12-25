// Short Arabic messages shown to merchants. No credential values or raw API details.

export const CARRIER_MESSAGES = {
  authFailed:
    "بيانات الوصول إلى ZR Express غير صحيحة أو غير مفعّلة. يرجى التواصل مع دعم ZR Express لتفعيل الوصول.",
  apiNotActive: "الوصول إلى واجهة ZR Express غير مفعّل لحسابك. يرجى التواصل مع دعم ZR Express.",
  invalidInput: "بيانات الطلب غير صالحة. يرجى التحقق من المعلومات والمحاولة مرة أخرى.",
  invalidTenant: "معرّف المستأجر غير صالح. يجب أن يكون UUID صحيحًا.",
  invalidApiKey: "مفتاح API غير صالح.",
  network: "تعذر الاتصال بـ ZR Express. يرجى المحاولة مرة أخرى لاحقًا.",
  server: "حدث خطأ مؤقت لدى ZR Express. يرجى المحاولة مرة أخرى لاحقًا.",
  notFound: "لم يتم العثور على الشحنة لدى ZR Express.",
  rateLimit: "تم تجاوز عدد الطلبات المسموح بها. يرجى المحاولة بعد دقيقة.",
  territoryMissing:
    "لم يتم العثور على الولاية أو البلدية لدى ZR Express. يرجى الاختيار من القائمة.",
  rateNotFound:
    "لم يتم العثور على سعر توصيل لهذه الوجهة لدى الناقل. يمكنك إدخال سعر التوصيل يدويًا.",
  hubMissing: "يرجى اختيار نقطة الاستلام من القائمة.",
  readyStateMissing:
    "تعذر تحديد حالة جاهزية الشحنة لدى ZR Express. يرجى التواصل مع دعم ZR Express.",
  trackingMissing: "لم يتم استلام رقم التتبع من ZR Express بعد إنشاء الشحنة.",
  labelFailed: "تعذر إنشاء ملصق الشحنة لدى ZR Express.",
  cancelFailed: "تعذر إلغاء الشحنة لدى ZR Express.",
  webhookInvalid: "توقيع Webhook غير صالح.",
  webhookNotConfigured: "لم يتم إعداد Webhook لهذا المتجر بعد.",
  generic: "حدث خطأ أثناء التعامل مع ZR Express. يرجى المحاولة مرة أخرى.",
  airtableSaveFailed: "تعذر حفظ اتصال Airtable. تحقق من الاتصال ثم حاول مرة أخرى.",
  noCredentials: "لم يتم حفظ بيانات الوصول إلى ZR Express بعد.",
  storeRequired: "المتجر غير محدد أو ليس لديك صلاحية الوصول إليه.",
  unauthorized: "يرجى تسجيل الدخول للمتابعة.",
  connectSuccess: "تم حفظ بيانات الاتصال بنجاح.",
  sendSuccess: "تم إرسال الطلب إلى ZR Express بنجاح.",
  syncSuccess: "تم تحديث حالة الشحنة بنجاح.",
  cancelSuccess: "تم إلغاء الشحنة بنجاح.",
  webhookIgnored: "تم استلام Webhook دون شحنة مطابقة.",
} as const;

export type CarrierMessageKey = keyof typeof CARRIER_MESSAGES;
