import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMPowerbiReportComponent } from "./arm-powerbi-report.component";
import { ARMPowerbiReportRoutingModule } from "./arm-powerbi-report.routing.module";

/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMPowerbiReportRoutingModule, CommonModule],
  declarations: [ARMPowerbiReportComponent]
})
export class ARMPowerbiReportModule {}
