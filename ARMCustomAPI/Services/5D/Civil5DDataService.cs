using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using DocumentFormat.OpenXml.Drawing.Diagrams;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Services._5D
{
    public class Civil5DDataService
    {
        private const string DISCIPLINE_CIVIL = "Civil";
        private readonly ApplicationDbContext _dbContext;

        public Civil5DDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCivil5DDataAsync(string config)
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllCivil5DDataAsync(config);
                await DeleteAllCivil5DTagRelDataAsync(config);
                await DeleteAllCivil5DChartDataAsync(config);

                await InsertCivil5DDataAsync(config);
                
                await transaction.CommitAsync();
            }
            catch (Exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_5D_CIVIL>> Get5DCivilData(string config)
        {
            return await _dbContext.FGIP_5D_CIVIL.Where(x => x.CONFIG == config).OrderBy(x => x.ARM5DObjCivilCategories).ToListAsync();
        }

        public async Task<List<FGIP_5D_CIVIL>> Get5DCivilDataByConfigAndCategory(string config, string category)
        {
            return await _dbContext.FGIP_5D_CIVIL
                                   .Where(x => x.CONFIG == config && x.ARM5DObjCivilCategories == category)
                                   .OrderBy(x => x.ARM5DObjCivilCategories)
                                   .ToListAsync();
        }

        public async Task<List<FGIP_5D_CHART>> Get5DCivilChartDataByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_5D_CHART
                           .Where(x => x.CONFIG == config && x.DISCIPLINE == discipline)
                           .Select(x => new FGIP_5D_CHART
                           {
                               OBID = x.OBID,
                               CONFIG = x.CONFIG,
                               DISCIPLINE = x.DISCIPLINE,
                               CATEGORY = x.CATEGORY,
                               VALUE = float.Parse(x.VALUE.ToString()),
                               TEXT = x.TEXT
                           })
                           .OrderBy(x => x.CATEGORY)
                           .ToListAsync();
        }

        #endregion

        #region Private Methods
        public async Task DeleteAllCivil5DDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_CIVIL WHERE CONFIG = '{0}'", config));
        }

        public async Task DeleteAllCivil5DTagRelDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_TAG WHERE CONFIG = '{0}' AND ARM5DDISCIPLINE = '{1}'", config, DISCIPLINE_CIVIL));
        }

        public async Task DeleteAllCivil5DChartDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_CHART WHERE CONFIG = '{0}' AND DISCIPLINE = '{1}'", config, DISCIPLINE_CIVIL));
        }

        public async Task InsertCivil5DDataAsync(string config)
        {
            //5D Civil
            string strQueryAll5DCivil = string.Format(
                @"
                SELECT 
                        CV5D.OBID AS [OBID],
                        CV5D.OBJUID AS [OBJUID],
                        CV5D.CONFIG AS [CONFIG],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilDiscipline' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILDISCIPLINE],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilCode' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILCODE],
	                    MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilCWPCode' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILCWPCODE],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilCategories' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILCATEGORIES],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilConsistencyTag' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILCONSISTENCYTAG],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilName' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILNAME],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilConcreteVolume' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILCONCRETEVOLUME],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilFabUnitCost' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILFABUNITCOST],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilConstructionUnitCost' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILCONSTRUCTIONUNITCOST],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilFabCost' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILFABCOST],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilInstallationCost' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILINSTALLATIONCOST],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilTotalCost' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILTOTALCOST],
                        MAX(CASE WHEN CV5DPR.PROPERTYDEFUID = 'ARM5DObjCivilRatio' THEN CV5DPR.STRVALUE END) AS [ARM5DOBJCIVILRATIO]
                    FROM 
                        DATAOBJ AS CV5D
                    INNER JOIN 
                        DATAOBJPR AS CV5DPR ON CV5DPR.OBJOBID = CV5D.OBID
                        AND CV5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                    WHERE 
                        CV5D.CONFIG = '{0}'
                        AND CV5D.OBJDEFUID = 'ARM5DObjectCivil'
                        AND CV5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                    GROUP BY 
                        CV5D.OBID, CV5D.OBJUID, CV5D.CONFIG
                ", config
            );

            var all5DCivilList = await _dbContext
                .FGIP_5D_CIVIL
                .FromSqlRaw(strQueryAll5DCivil).AsNoTracking().ToListAsync();

            if (all5DCivilList.Any())
            {
                // FGIP_5D_CIVIL
                _dbContext.FGIP_5D_CIVIL.AddRange(all5DCivilList);
                _dbContext.SaveChanges();

                //ChartData
                //1. Get Total Cost
                var totalCostSum = all5DCivilList.Sum(civilData => _5DUtil.ConvertStringToNumber(civilData.ARM5DObjCivilTotalCost));

                //2. Get Distinct Categories
                var distinctCategories = all5DCivilList
                                        .Select(civilData => civilData.ARM5DObjCivilCategories)
                                        .Distinct()
                                        .ToList();

                var chartDataList = new List<FGIP_5D_CHART>();
                foreach (var categories in distinctCategories)
                {
                    var totalCostSumForCategory = all5DCivilList
                                                    .Where(civilData => civilData.ARM5DObjCivilCategories == categories)
                                                    .Sum(civilData => _5DUtil.ConvertStringToNumber(civilData.ARM5DObjCivilTotalCost));
                    var percentage = totalCostSumForCategory / totalCostSum;

                    FGIP_5D_CHART chartItem = new FGIP_5D_CHART
                    {
                        OBID = Guid.NewGuid().ToString(),
                        CONFIG = config,
                        DISCIPLINE = DISCIPLINE_CIVIL,
                        CATEGORY = categories,
                        VALUE = (float)percentage,
                        TEXT = totalCostSumForCategory.ToString()
                    };
                    chartDataList.Add(chartItem);
                }

                // FGIP_5D_CHART
                _dbContext.FGIP_5D_CHART.AddRange(chartDataList);
                _dbContext.SaveChanges();
            }

            // 5D Civil - Tag rel
            string strQueryAll5DCivilTagRel = string.Format(
                @"
                    SELECT 
                        ALLTAG.OBID,
                        ALLTAG.OBJUID,
                        ALLTAG.CONFIG,
                        ALLTAG.NAME,
	                    ALLTAG.DESCRIPTION,
	                    ALLTAG.SDAITEMCLASSIFICATION,
	                    ALLTAG.ARMTAGDISCIPLINE,
	                    ALLTAG.ARMSENADISCIPLINE,
	                    ALLTAG.CREATIONDATE,
	                    ALLTAG.LASTUPDATEDATE,
                        CIVIL.ARM5DOBJCIVILDISCIPLINE AS ARM5DDISCIPLINE,
                        CIVIL.ARM5DOBJCIVILCATEGORIES AS ARM5DCATEGORIES
                    FROM 
                        (SELECT TAGOBJ.OBID AS OBID
			                    , TAGOBJ.OBJUID AS OBJUID    
			                    , TAGOBJ.CONFIG AS CONFIG
			                    , MAX(TAGOBJ.OBJNAME) AS NAME
			                    , MAX(TAGOBJ.DESCRIPTION) AS DESCRIPTION
			                    , MAX(CASE WHEN TAGPROPERTY.PROPERTYDEFUID = 'ARMTagClassName' THEN CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END END) AS [SDAITEMCLASSIFICATION]
			                    , MAX(TAGDISCIPLINEOBJ.OBJNAME) AS [ARMTAGDISCIPLINE]
			                    , MAX(CASE WHEN TAGPROPERTY.PROPERTYDEFUID = 'ARMSENADiscipline' THEN CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END END) AS [ARMSENADISCIPLINE]
			                    , MAX(TAGOBJ.CREATIONDATE) AS CREATIONDATE
			                    , MAX(TAGOBJ.LASTUPDATED) AS LASTUPDATEDATE
   			                    FROM DATAOBJ AS TAGOBJ      		
					                    LEFT OUTER JOIN DATAOBJPR AS TAGDISCIPLINE
      					                    ON TAGOBJ.OBID = TAGDISCIPLINE.OBJOBID
      					                    AND TAGDISCIPLINE.PROPERTYDEFUID = 'ARMSENADiscipline'
      					                    AND TAGDISCIPLINE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS TAGDISCIPLINEOBJ
      					                    ON TAGDISCIPLINE.STRVALUE = TAGDISCIPLINEOBJ.OBJUID
      					                    AND TAGDISCIPLINEOBJ.OBJDEFUID = 'EnumEnum'
      					                    AND TAGDISCIPLINEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN DATAOBJPR AS TAGPROPERTY
      					                    ON TAGOBJ.OBID = TAGPROPERTY.OBJOBID
      					                    AND TAGPROPERTY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYUOM
         					                    ON TAGPROPERTY.UOM = PROPERTYUOM.OBJUID
         					                    AND PROPERTYUOM.OBJDEFUID ='UoMEnum'
         					                    AND PROPERTYUOM.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYENUM
         					                    ON TAGPROPERTY.STRVALUE = PROPERTYENUM.OBJUID
         					                    AND PROPERTYENUM.OBJDEFUID ='EnumEnum'
         					                    AND PROPERTYENUM.TERMINATIONDATE = '9999/12/31-23:59:59:999'
   			                    WHERE TAGOBJ.OBJDEFUID = 'FDWTAG'
		                    GROUP BY TAGOBJ.OBID, TAGOBJ.OBJUID, TAGOBJ.CONFIG) AS ALLTAG
                    INNER JOIN FGIP_5D_CIVIL AS CIVIL
                    ON 
	                    ALLTAG.CONFIG = '{0}'
	                    AND CIVIL.CONFIG = '{0}'
                        AND ALLTAG.NAME = CIVIL.ARM5DOBJCIVILCONSISTENCYTAG
                 ", config
            );

            var all5DCivlTagRelList = await _dbContext
                .FGIP_5D_TAG
                .FromSqlRaw(strQueryAll5DCivilTagRel).AsNoTracking().ToListAsync();

            if (all5DCivlTagRelList.Any())
            {
                var grouped5DCivilTagRelData = all5DCivlTagRelList
                    .GroupBy(r => new { r.OBID })
                    .Select(g => new FGIP_5D_TAG
                    {
                        OBID = g.Key.OBID,
                        OBJUID = g.Max(x =>  x.OBJUID),
                        CONFIG = g.Max(x =>  x.CONFIG),
                        Name = g.Max(x => x.Name),
                        Description = g.Max(x => x.Description),
                        SDAItemClassification = g.Max(x => x.SDAItemClassification),
                        ARMTagDiscipline = g.Max(x => x.ARMTagDiscipline),
                        ARMSENADiscipline = g.Max(x => x.ARMSENADiscipline),
                        CreationDate = g.Max(x => x.CreationDate),
                        LastUpdateDate = g.Max(x => x.LastUpdateDate),
                        ARM5DDISCIPLINE = g.Max(x => x.ARM5DDISCIPLINE),
                        ARM5DCATEGORIES = g.Max(x => x.ARM5DCATEGORIES)
                    })
                .ToList();

                _dbContext.FGIP_5D_TAG.AddRange(grouped5DCivilTagRelData);
                _dbContext.SaveChanges();
            }
        }        
        #endregion
    }
}

