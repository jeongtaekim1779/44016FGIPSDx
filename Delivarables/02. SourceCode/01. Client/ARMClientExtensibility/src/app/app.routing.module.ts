import { NgModule } from "@angular/core";
import { Router, RouterModule, Routes } from "@angular/router";
import { MessageService } from "primeng/api";

import { HostGuard } from "./guards/host.guard";
import { ISettings } from "./interfaces/isettings";
import { ClientCommunicationService } from "./services/client-communication.service";
import { SettingsService } from "./services/settings.service";

/**
 * Defines all routes for the application and what to load when those routes are navigated to
 */
// canActivate: [HostGuard],
// canActivateChild: [HostGuard],
const routes: Routes = [
  {
    canActivate: [HostGuard],
    canActivateChild: [HostGuard],
    path: "",
    children: [
      {
        path: "arm-template-magement",
        loadChildren: () => import("./routes/arm-template-magement/arm-template-magement.module").then((m) => m.ARMTemplateManagementModule)
      },
      {
        path: "arm-load-object",
        loadChildren: () => import("./routes/arm-load-object/arm-load-object.module").then((m) => m.ARMLoadObjectModule)
      },
      {
        path: "arm-inconsistency-report",
        loadChildren: () => import("./routes/arm-inconsistency-report/arm-inconsistency-report.module").then((m) => m.ARMInconsistencyReportModule)
      },
      {
        path: "arm-construction-simulation",
        loadChildren: () => import("./routes/arm-construction-simulation/arm-construction-simulation.module").then((m) => m.ARMConstructionSimulationModule)
      },
      {
        path: "arm-powerbi-report",
        loadChildren: () => import("./routes/arm-powerbi-report/arm-powerbi-report.module").then((m) => m.ARMPowerbiReportModule)
      },
      {
        path: "arm-powerbi-embedded-report",
        loadChildren: () => import("./routes/arm-powerbi-embedded-report/arm-powerbi-embedded-report.module").then((m) => m.ARMPowerbiEmbeddedReportModule)
      },
      {
        path: "arm-5d-dashboard",
        loadChildren: () => import("./routes/arm-5d-dashboard/arm-5d-dashboard.module").then((m) => m.ARM5DDashboardModule)
      },
      {
        path: "arm-comment-create",
        loadChildren: () => import("./routes/arm-comment-create/arm-comment-create.module").then((m) => m.ARMCommentCreateModule)
      },
      {
        path: "arm-comment-search",
        loadChildren: () => import("./routes/arm-comment-search/arm-comment-search.module").then((m) => m.ARMCommentSearchModule)
      },
      {
        path: "arm-p6-search",
        loadChildren: () => import("./routes/arm-p6-search/arm-p6-search.module").then((m) => m.ARMP6SearchModule)
      },
      {
        path: "arm-p6-create",
        loadChildren: () => import("./routes/arm-p6-create/arm-p6-create.module").then((m) => m.ARMP6CreateModule)
      },
    ]
  },
  {
    path: "error",
    loadChildren: () => import("./routes/error-page/error-page.module").then((m) => m.ErrorPageModule)
  },
  {
    path: "**",
    redirectTo: "error"
  }
];

/**
 * Before the application starts read the settings file and store the results
 *
 */
@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      useHash: true,
      initialNavigation: "disabled"
    })
  ],
  providers: [HostGuard],
  exports: [RouterModule]
})
export class AppRoutingModule {
  constructor(
    private router: Router,
    private settingsService: SettingsService,
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService
  ) {
    this.settingsService.getSettings().subscribe((x: ISettings) => {
      this.settingsService.settings = x;
      try {
        this.clientCommunicationService.initialize(x.clientUrl);
      } catch (error) {
        this.messageService.add({
          severity: "error",
          summary: "Error",
          detail: error,
          sticky: true
        });
      }
      this.router.initialNavigation();
    });
  }
}
