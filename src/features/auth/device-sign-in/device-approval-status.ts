export type DeviceApprovalStatus = 'waiting' | 'expired' | 'signed-in';

export interface DeviceApprovalPollResponse {
  status: DeviceApprovalStatus;
}
