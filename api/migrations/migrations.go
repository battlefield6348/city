package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// all 依時間順序列出所有 migration；ID 用 YYYYMMDDHHMM_描述。
var all = []*gormigrate.Migration{
	createUsersAndSessions,
	createIssues,
	createSprints,
	createCommentsAttachments,
	addJiraIDs,
	addIssueLinkJiraID,
	addIssueStoryPoints,
	addViewerRole,
	createAPITokens,
	addUserDeletedAt,
	addUserAvatar,
	allowSubtaskStoryPoints,
	addUserColor,
	createLabelColors,
	createDeploymentTracking,
	addDeploymentNotRequired,
	createCityGossip,
	dropCityGossipAuthor,
	addIssueDeploymentCreatedAt,
	createPerformanceReviews,
	createPerformanceReviewAttachments,
	addAPITokenReviews,
	allowReviewItemAttachments,
	createCityNotebook,
	createCityRebuilds,
	createBrawlRecords,
	addUserAgeGate,
	addUserTitanSlayer,
	createTeams,
	addUserScoutUniform,
	createLabProgress,
	createMentions,
	addNewcomerRole,
	addCloudCloak,
}

// Run 套用尚未執行的 migration。
func Run(db *gorm.DB) error {
	// gormigrate 在清單為空時會回 ErrNoMigrationDefined
	if len(all) == 0 {
		return nil
	}
	return gormigrate.New(db, gormigrate.DefaultOptions, all).Migrate()
}
