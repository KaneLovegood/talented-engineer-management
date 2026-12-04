/**
 * Centralized notification message templates for in-app and email notifications.
 * Provides unified, polite, and well-structured Vietnamese messages.
 */

export interface NotificationContent {
  title: string;
  message: string;
}

export const NotificationTemplates = {
  cycleOpened(cycleName: string, programName: string): NotificationContent {
    const includesProgram =
      Boolean(programName?.trim()) &&
      cycleName.toLowerCase().includes(programName.trim().toLowerCase());
    return {
      title: 'Đợt xét tuyển mới đã mở',
      message: includesProgram
        ? `Đợt xét tuyển "${cycleName}" đã chính thức mở nhận hồ sơ.`
        : `Đợt xét tuyển "${cycleName}" của chương trình ${programName} đã chính thức mở nhận hồ sơ.`,
    };
  },

  cycleResetForRuleSetEdit(cycleName: string, ruleSetName: string): NotificationContent {
    return {
      title: `Đợt "${cycleName}" đã đặt lại để cập nhật bộ tiêu chí`,
      message: `Bộ tiêu chí "${ruleSetName}" của đợt "${cycleName}" đang được chỉnh sửa nên đợt tạm dừng nhận hồ sơ và các hồ sơ trước đó đã được đặt lại. Thành tích gốc trong kho cá nhân vẫn được giữ nguyên; vui lòng kiểm tra và nộp lại khi đợt mở lại.`,
    };
  },

  applicationSubmitted(cycleName: string): NotificationContent {
    return {
      title: 'Có hồ sơ mới cần thẩm định',
      message: `Hồ sơ của sinh viên đã được nộp vào đợt "${cycleName}".`,
    };
  },

  applicationResubmitted(cycleName: string, submissionRevision: number): NotificationContent {
    return {
      title: 'Hồ sơ có cập nhật cần thẩm định lại',
      message: `Sinh viên đã cập nhật hồ sơ trong đợt "${cycleName}" (bản nộp lần ${submissionRevision}).`,
    };
  },

  applicationApproved(cycleName: string, scoreLabel: string, score: number): NotificationContent {
    return {
      title: 'Hồ sơ đã được duyệt',
      message: `Hồ sơ của bạn đã được duyệt. ${scoreLabel}: ${score.toFixed(2)} điểm.`,
    };
  },

  applicationNeedsSupplement(cycleName: string, previewOrItems: string): NotificationContent {
    return {
      title: 'Hồ sơ cần bổ sung minh chứng',
      message: `Hồ sơ cho đợt "${cycleName}" cần bổ sung minh chứng: ${previewOrItems}. Vui lòng cập nhật sớm.`,
    };
  },

  applicationRejected(
    cycleName: string,
    reason?: string | null,
    cycleType?: string | null,
  ): NotificationContent {
    const reasonText = reason ? ` Lý do: ${reason}` : '';
    if (cycleType === 'PROMOTION') {
      return {
        title: 'Chưa đạt điều kiện xét lên lớp',
        message: `Bạn chưa đạt điều kiện xét lên lớp trong đợt "${cycleName}" và vẫn được giữ lại lớp hiện tại.${reasonText}`,
      };
    }
    if (cycleType === 'COMPLETION') {
      return {
        title: 'Chưa đạt điều kiện xét hoàn thành',
        message: `Hồ sơ của bạn trong đợt "${cycleName}" chưa đạt điều kiện xét hoàn thành.${reasonText}`,
      };
    }
    return {
      title: 'Hồ sơ xét tuyển không đạt',
      message: `Hồ sơ của bạn trong đợt "${cycleName}" không đạt yêu cầu xét duyệt.${reasonText}`,
    };
  },

  applicationReminder(
    cycleName: string,
    deadline?: string | null,
    customMessage?: string | null,
  ): NotificationContent {
    const deadlinePart = deadline ? ` trước ngày ${deadline}` : '';
    const customPart = customMessage?.trim()
      ? ` Lời nhắn từ ban quản lý: "${customMessage.trim()}".`
      : '';
    return {
      title: `Nhắc nhở nộp hồ sơ: ${cycleName}`,
      message: `Bạn chưa hoàn tất nộp hồ sơ cho đợt "${cycleName}". Vui lòng kiểm tra và nộp hồ sơ${deadlinePart}.${customPart}`,
    };
  },

  studentAddedToClass(
    classLabel: string,
    programName: string,
    adminReason?: string,
  ): NotificationContent {
    const reasonText = adminReason ? ` Ghi chú: ${adminReason}` : '';
    return {
      title: 'Thông báo phân lớp học',
      message: `Bạn đã được phân vào lớp ${classLabel} thuộc chương trình ${programName}.${reasonText}`,
    };
  },

  studentRemovedFromClass(className: string, adminReason?: string): NotificationContent {
    const reasonText = adminReason ? ` Lý do: ${adminReason}` : '';
    return {
      title: 'Thông báo loại khỏi lớp',
      message: `Bạn đã được điều chỉnh ra khỏi lớp ${className}.${reasonText}`,
    };
  },

  cycleProposalSubmitted(
    cycleName: string,
    programName?: string,
    submitterName?: string,
  ): NotificationContent {
    return {
      title: 'Có dự thảo danh sách trúng tuyển cần thẩm định',
      message: `Đơn vị xét tuyển (${submitterName || 'Khoa/Viện'}) đã gửi trình dự thảo danh sách trúng tuyển đợt "${cycleName}" (${programName || ''}). Vui lòng thẩm định.`,
    };
  },

  cycleProposalForwarded(cycleName: string, programName?: string): NotificationContent {
    return {
      title: 'Có danh sách trúng tuyển cần Ban Giám hiệu phê duyệt',
      message: `Phòng Đào tạo đã thẩm định và trình dự thảo danh sách trúng tuyển đợt "${cycleName}" (${programName || ''}) lên Ban Giám hiệu phê duyệt.`,
    };
  },

  cycleProposalApprovedByRector(cycleName: string, decisionNo: string): NotificationContent {
    return {
      title: 'Ban Giám hiệu đã phê duyệt danh sách',
      message: `Ban Giám hiệu đã phê duyệt danh sách trúng tuyển đợt "${cycleName}" theo Quyết định số ${decisionNo}. Bạn có thể tiến hành công bố danh sách chính thức cho sinh viên.`,
    };
  },

  cycleProposalDecidedByRectorToAcademicAffairs(
    cycleName: string,
    rectorDecision: 'APPROVED' | 'REJECTED',
    decisionNo?: string,
  ): NotificationContent {
    const isApprove = rectorDecision === 'APPROVED';
    return {
      title: isApprove
        ? 'Ban Giám hiệu đã phê duyệt danh sách'
        : 'Ban Giám hiệu yêu cầu điều chỉnh danh sách',
      message: isApprove
        ? `Ban Giám hiệu đã phê duyệt danh sách đợt "${cycleName}" (Số QĐ: ${decisionNo || '—'}). Vui lòng chuyển kết quả về đơn vị đào tạo.`
        : `Ban Giám hiệu đã có ý kiến yêu cầu điều chỉnh danh sách đợt "${cycleName}". Vui lòng chuyển kết quả về đơn vị đào tạo.`,
    };
  },

  cycleProposalResultReturned(
    cycleName: string,
    decision: 'APPROVED' | 'REJECTED',
    decisionNo?: string,
    returnNotes?: string | null,
  ): NotificationContent {
    const isApprove = decision === 'APPROVED';
    const noteText = returnNotes ? ` Ghi chú PĐT: ${returnNotes}` : '';
    return {
      title: isApprove
        ? 'Phòng Đào tạo trả kết quả: BGH đã phê duyệt danh sách'
        : 'Phòng Đào tạo trả kết quả: Yêu cầu điều chỉnh danh sách',
      message: isApprove
        ? `Phòng Đào tạo thông báo: Ban Giám hiệu đã phê duyệt danh sách trúng tuyển đợt "${cycleName}" theo Quyết định số ${decisionNo || '—'}.${noteText}`
        : `Phòng Đào tạo thông báo: Ban Giám hiệu yêu cầu điều chỉnh danh sách đợt "${cycleName}".${noteText}`,
    };
  },

  cycleProposalRejected(cycleName: string, notes?: string | null): NotificationContent {
    return {
      title: 'Yêu cầu điều chỉnh lại danh sách trúng tuyển',
      message: `Dự thảo danh sách trúng tuyển đợt "${cycleName}" đã bị yêu cầu điều chỉnh lại.${notes ? ` Lý do / Chỉ đạo: ${notes}` : ''}`,
    };
  },

  cycleProposalPublished(
    cycleName: string,
    programName: string,
    isAccepted: boolean,
  ): NotificationContent {
    return {
      title: isAccepted
        ? 'Kết quả trúng tuyển chính thức'
        : 'Thông báo kết quả xét tuyển chính thức',
      message: isAccepted
        ? `Chúc mừng bạn đã trúng tuyển chương trình ${programName} trong đợt ${cycleName}. Kết quả chính thức đã được công bố.`
        : `Đợt xét tuyển "${cycleName}" của chương trình ${programName} đã công bố kết quả chính thức. Rất tiếc, hồ sơ của bạn chưa đủ điều kiện trúng tuyển trong đợt này. Cảm ơn bạn đã quan tâm và nộp hồ sơ tham gia chương trình.`,
    };
  },

  ruleSetAccessRequested(
    ruleSetName: string,
    requesterDesc: string,
    roleLabel: string,
  ): NotificationContent {
    return {
      title: 'Yêu cầu quyền truy cập bộ tiêu chí',
      message: `${requesterDesc} yêu cầu quyền ${roleLabel} bộ tiêu chí "${ruleSetName}".`,
    };
  },

  ruleSetAccessReviewed(
    ruleSetName: string,
    roleLabel: string,
    actionLabel: string,
    note?: string | null,
  ): NotificationContent {
    const notePart = note?.trim() ? ` Lời nhắn: "${note.trim()}".` : '';
    return {
      title: `Yêu cầu quyền truy cập bộ tiêu chí đã được ${actionLabel}`,
      message: `Yêu cầu quyền ${roleLabel} bộ tiêu chí "${ruleSetName}" của bạn đã được ${actionLabel}.${notePart}`,
    };
  },

  ruleSetCommentAdded(
    ruleSetName: string,
    commenterName: string,
    snippet: string,
  ): NotificationContent {
    return {
      title: 'Bình luận mới về bộ tiêu chí',
      message: `${commenterName} đã để lại bình luận trên bộ tiêu chí "${ruleSetName}": "${snippet}".`,
    };
  },

  ruleSetCommentReplied(
    ruleSetName: string,
    replierName: string,
    snippet: string,
  ): NotificationContent {
    return {
      title: 'Phản hồi mới về bình luận của bạn',
      message: `${replierName} đã trả lời bình luận của bạn trên bộ tiêu chí "${ruleSetName}": "${snippet}".`,
    };
  },

  ruleSetShared(
    ruleSetName: string,
    roleLabel: string,
    sharerName: string,
    customMessage?: string | null,
  ): NotificationContent {
    const notePart = customMessage?.trim() ? ` Lời nhắn: "${customMessage.trim()}".` : '';
    return {
      title: 'Bạn được chia sẻ quyền truy cập bộ tiêu chí',
      message: `${sharerName} đã chia sẻ quyền ${roleLabel} bộ tiêu chí "${ruleSetName}" cho bạn.${notePart}`,
    };
  },
};
