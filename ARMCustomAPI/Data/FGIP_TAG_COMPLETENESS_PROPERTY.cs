using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class FGIP_TAG_COMPLETENESS_PROPERTY
    {
        [Key]
        public string? CLASS_UID { get; set; }
        [Key]
        public string? CLASS_NAME { get; set; }
        public string? PROPERTY_UID { get; set; }
        public string? PROPERTY_DISPLAYNAME { get; set; }
        public string? PROPERTY_DESCRIPTION { get; set; }
        public string? PROPERTY_SCOPEDBY { get; set; }
        public string? IS_MANDATORY { get; set; }
    }
}
