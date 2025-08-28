using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class FGIP_TAG_COMPLETENESS_DETAILS
    {
        [Key]
        public string? OBID { get; set; } 
        public string? UID { get; set; }
        public string? NAME { get; set; }
        public string? CONFIG { get; set; }
        public string? DISCIPLINE { get; set; }
        public string? CLASS_NAME { get; set; }
        [Key]
        public string? PROPERTY_UID { get; set; }
        public string? PROPERTY_VALUE { get; set; }
        public string? PROPERTY_UOM { get; set; }
    }
}
