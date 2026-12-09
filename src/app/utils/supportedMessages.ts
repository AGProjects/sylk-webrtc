import { locationSharing } from 'sylkrtc';

export interface MessageLike {
    contentType?: string;
    content?: unknown;
    state?: string;
    dispositionState?: string;
    dispositionNotification?: string[];
}

const METADATA_TYPE = 'application/sylk-message-metadata';
const CALL_RECORD_TYPE = 'application/blink-call-detail-record';

const DISPLAYABLE_TYPES = new Set([
    'text/plain',
    'text/html',
    'text/pgp-public-key',
    'application/sylk-file-transfer',
    CALL_RECORD_TYPE
]);

const isImageType = (contentType = '') => contentType.startsWith('image/');

const isLocationType = (contentType?: string) =>
    Boolean(contentType && locationSharing?.isLocationSharing?.(contentType));

const isOtrMessage = (message: MessageLike) =>
    typeof message.content === 'string' && message.content.startsWith('?OTRv');

export function isDisplayable(message?: MessageLike | null): boolean {
    if (!message || isOtrMessage(message)) return false;
    const { contentType } = message;
    return DISPLAYABLE_TYPES.has(contentType || '')
        || isImageType(contentType)
        || isLocationType(contentType);
}

export function isStorable(message?: MessageLike | null): boolean {
    if (!message) return false;
    return isDisplayable(message) || message.contentType === METADATA_TYPE;
}

export function countsAsUnread(message?: MessageLike | null): boolean {
    if (!message || !isDisplayable(message)) return false;
    if (isLocationType(message.contentType) || message.contentType === CALL_RECORD_TYPE) return false;

    return message.state === 'received'
        && message.dispositionState !== 'displayed'
        && Array.isArray(message.dispositionNotification)
        && message.dispositionNotification.includes('display');
}
