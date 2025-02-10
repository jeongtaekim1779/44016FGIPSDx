using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {            
            modelBuilder.Entity<FGIP_TAG_CONSISTENCY_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE, e.CLASS_NAME });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_DETAILS>().HasKey(e => new { e.OBID, e.PROPERTY_UID });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_PROPERTY>().HasKey(e => new { e.CLASS_UID, e.PROPERTY_UID });

            modelBuilder.Entity<ConsistencyTagDocRel>().HasNoKey();
        }

        public DbSet<FGIP_TAG_CONSISTENCY_DETAILS> FGIP_TAG_CONSISTENCY_DETAILS { get; set; }
        public DbSet<FGIP_TAG_CONSISTENCY_SUMMARY> FGIP_TAG_CONSISTENCY_SUMMARY { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_DETAILS> FGIP_TAG_COMPLETENESS_DETAILS { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_SUMMARY> FGIP_TAG_COMPLETENESS_SUMMARY { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_PROPERTY> FGIP_TAG_COMPLETENESS_PROPERTY { get; set; }
        public DbSet<ConsistencyTagDocRel> ConsistencyTagDocRel { get; set; }
    }
}
