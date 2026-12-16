import { useContext } from "react";

import { UserContext } from "../Global/Authorized";

import Home from "./Home/Main";
import DiscoverMain from "./Discover/Main";
import ConnectMain from "./Connect/Main";
import DevelopMain from "./Develop/Main";
import ReviewMain from "./Review/Main";
import Journals from "./Journal/Main";
// import Chats from "./Chat/Main";
import TeacherClasses from "./TeacherClasses/Main";
import StudentClasses from "./StudentClasses/Main";
import Settings from "./Settings/Router";
import MediaLibraryMain from "./MediaLibrary/Main";
import ConsentMain from "./Consent/Main";
import ProposalsMain from "./Proposals/Main";
import ResourcesMain from "./Resources/Main";
import LessonsMain from "./Lessons/Main";
import TagsMain from "./Tags/Main";
import UpdatesMain from "./Updates/Main";
import TicketsMain from "./Tickets/Main";
import UserPage from "./UserPage/Main";
import Assignments from "./Assignment/Main";
import Boards from "./Boards/Main";
import ResearchMain from "./Research/Main";
import SponsorConnectMain from "./SponsorConnect/Main";

// admin area
import ManagementMain from "./Management/Main";
import AdminFormsMain from "./Admin/Forms/Main";
import AdminMilestonesMain from "./Admin/Milestones/Main";
import AdminDoeDataMain from "./Admin/DoeData/Main";
import Profile from "./Profile/Router";

export default function DashboardRouter({ query }) {
  const { user } = useContext(UserContext);
  const { area } = query;

  if (area === "discover") {
    return <DiscoverMain query={query} user={user} />;
  }

  if (area === "connect") {
    return <ConnectMain query={query} user={user} />;
  }

  // Sponsor Connect/Opportunities UI; path /dashboard/sponsor-connect/* avoids colliding with /dashboard/connect
  if (area === "sponsor-connect") {
    return <SponsorConnectMain query={query} user={user} />;
  }

  if (area === "develop") {
    return <DevelopMain query={query} user={user} />;
  }

  if (area === "review") {
    return <ReviewMain query={query} user={user} />;
  }

  if (area === "journals") {
    return <Journals query={query} user={user} />;
  }

  // if (area === "chats") {
  //   return <Chats query={query} user={user} />;
  // }

  if (area === "settings") {
    return <Settings query={query} user={user} />;
  }

  if (area === "media") {
    return <MediaLibraryMain query={query} user={user} />;
  }

  if (area === "myclasses") {
    return <TeacherClasses query={query} user={user} />;
  }

  if (area === "boards") {
    return <Boards query={query} user={user} />;
  }

  if (area === "classes") {
    return <StudentClasses query={query} user={user} />;
  }

  if (area === "assignments") {
    return <Assignments query={query} user={user} />;
  }

  if (area === "research") {
    return <ResearchMain query={query} user={user} />;
  }

  if (area === "proposals") {
    return <ProposalsMain query={query} user={user} />;
  }

  if (area === "resources") {
    return <ResourcesMain query={query} user={user} />;
  }

  if (area === "lessons") {
    return <LessonsMain query={query} user={user} />;
  }

  if (area === "irb") {
    return <ConsentMain query={query} user={user} />;
  }

  if (area === "management") {
    return <ManagementMain query={query} user={user} />;
  }

  if (area === "admin-forms") {
    return <AdminFormsMain query={query} user={user} />;
  }

  if (area === "admin-milestones") {
    return <AdminMilestonesMain query={query} user={user} />;
  }

  if (area === "admin-doe-data") {
    return <AdminDoeDataMain query={query} user={user} />;
  }

  if (area === "tags") {
    return <TagsMain query={query} user={user} />;
  }

  if (area === "updates") {
    return <UpdatesMain query={query} user={user} />;
  }

  if (area === "tickets") {
    return <TicketsMain query={query} user={user} />;
  }

  if (area === "students") {
    return <UserPage query={query} user={user} />;
  }

  if (area === "mentors") {
    return <UserPage query={query} user={user} />;
  }

  if (area === "profile") {
    return <Profile query={query} user={user} />;
  }

  return <Home query={query} user={user} />;
}
