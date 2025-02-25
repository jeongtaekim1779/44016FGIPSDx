import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARM5DDashboardComponent } from "./arm-5d-dashboard.component";
import { ARM5DDashboardRoutingModule } from "./arm-5d-dashboard.routing.module";

/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARM5DDashboardRoutingModule, CommonModule],
  declarations: [ARM5DDashboardComponent]
})
export class ARM5DDashboardModule {}
