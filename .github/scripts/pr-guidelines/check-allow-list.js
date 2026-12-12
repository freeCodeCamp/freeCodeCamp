'use strict';

const ALLOWED_LOGINS = ['camperbot', 'renovate[bot]'];
const TEAM_SLUGS = ['dev-team', 'curriculum', 'staff', 'moderators'];

const isActiveMember = async ({ members, org, team_slug, username }) => {
  try {
    const { data } = await members.rest.teams.getMembershipForUserInOrg({
      org,
      team_slug,
      username
    });
    return data.state === 'active';
  } catch (error) {
    if (error.status === 404) return false;
    throw error;
  }
};

module.exports = async ({ members, org, username }) => {
  if (ALLOWED_LOGINS.includes(username)) return true;
  const results = await Promise.all(
    TEAM_SLUGS.map(team_slug =>
      isActiveMember({ members, org, team_slug, username })
    )
  );
  return results.some(Boolean);
};
