// Shared helper: loads project config bundled with the site.
// To add a new client, edit data/projects.json and redeploy.
const projects = require("../../data/projects.json");

function getProject(id) {
  return projects[id] || null;
}

module.exports = { getProject };
